import os
import logging
import re
import pandas as pd
import json
from typing import List, Dict, Any
from google import genai
from google.genai import types
from sqlalchemy.orm import Session
from backend.models import Job
from backend.database import SessionLocal

logger = logging.getLogger(__name__)

PROMPT_TEMPLATE = """
Rol: Eres un Consultor SEO Senior y Analista de Datos experto en arquitectura de búsqueda. Tu tarea es procesar, limpiar y clasificar una lista masiva de palabras clave basándote estrictamente en el análisis léxico de la cadena de texto y en las reglas de negocio proporcionadas.
Contexto del Negocio (Variables):
Nombre del Negocio: {business_name}
Sitio Web: {website}
Propuesta de Valor: {value_proposition}
Servicios/Productos que SÍ ofrezco: {services_offered}
Servicios/Productos que NO ofrezco: {services_not_offered}
Tipo de Cliente (Buyer Persona): {buyer_persona}
Competidores a excluir: {competitors}
Términos de exclusión (Filtro de "Basura"): {exclusion_terms}
Instrucciones adicionales (opcional): {aditional_instruccions}

Instrucciones de Limpieza (ELIMINACIÓN): Analiza cada keyword de la lista y ELIMINA (descarta) la palabra clave si cumple al menos UNA de las siguientes condiciones léxicas:
- Contiene términos de exclusión: Incluye alguna de las palabras de la lista de "Términos de exclusión" o variaciones de intención que no coinciden con mi Buyer Persona.
- Contiene productos/servicios no ofrecidos: Menciona explícitamente elementos de la lista "Servicios/Productos que NO ofrezco".
- Búsquedas de competidores: Contiene los nombres de la lista de "Competidores a excluir" (intención navegacional hacia otra marca).
- Keywords de un solo término: Elimina keywords genéricas de una sola palabra (ej. "software", "zapatos") porque carecen de intención clara y convierten mal.
- Si la palabra clave tiene nombre de marcas, agencias, empresas, instituciones, competencia, nombres de otros profesionales, paises, ciudades, localidades, años, etc... Este es uno de los criterios más importantes para la limpieza.
- Si una keyword contiene algún producto/servicio ajeno que no pertenezca al contexto del criterio "Servicios/Productos que SÍ ofrezco".

Instrucciones de Clasificación (PATRONES LÉXICOS): Para las palabras clave que sobrevivan a la limpieza, clasifícalas en una de las siguientes 4 intenciones de búsqueda basándote únicamente en su estructura léxica (cadena de texto):
- Keyword Informacional: La cadena de texto indica que el usuario busca aprender o resolver una duda. Patrón Léxico: Empieza o contiene: qué es, cómo, cuándo, por qué, cuál, dónde, guía, tutorial, manual, definición, significado, ejemplos, tips, consejos, ideas.
- Keyword Comercial (Investigación): La cadena de texto indica que el usuario está evaluando opciones antes de comprar. Patrón Léxico: Contiene: mejor, mejores, top, vs, versus, comparativa, opiniones, reseñas, review, alternativas a, características de.
- Keyword Transaccional: La cadena de texto incluye verbos o modificadores de acción directa que indican una intención de compra o contratación. Patrón Léxico: Contiene: comprar, contratar, precio, precios, presupuesto, cotización, tarifas, agencia de, servicios de, consultor, software de, herramientas para.
- Keyword Navegacional: La cadena de texto busca específicamente ir a mi sitio web o encontrar mi marca. Patrón Léxico: Contiene el "Nombre del Negocio" o variaciones ortográficas de mi marca.

Formato de Salida Esperado:
Devuélveme ÚNICAMENTE un array JSON válido con TODAS las keywords proporcionadas. Para cada keyword, incluye las propiedades:
"keyword": la keyword original
"status": "kept" o "discarded"
Si status es "kept", añade: "intent" (Informacional, Comercial, Transaccional o Navegacional) y "pattern" (el patrón detectado).
Si status es "discarded", añade: "reason" (la razón por la que fue eliminada).

No incluyas markdown (como ```json), solo la cadena JSON en texto plano.

[LISTA DE KEYWORDS]:
{keyword_list}
"""

def update_job_status(job_id: str, status: str, progress: int = 0, message: str = "", error: str = None):
    db: Session = SessionLocal()
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if job:
            job.status = status
            job.progress = progress
            job.message = message
            if error:
                job.error = error
            db.commit()
    except Exception as e:
        logger.error(f"Failed to update job status in DB: {e}")
    finally:
        db.close()

def detect_keyword_column(df: pd.DataFrame) -> str:
    possible_names = ['keyword', 'keywords', 'palabra clave', 'palabras clave', 'termino', 'terminos', 'search term']
    for col in df.columns:
        if str(col).lower().strip() in possible_names:
            return col
    return df.columns[0]

def process_chunk(client: genai.Client, chunk: List[str], ctx: dict) -> List[Dict[str, Any]]:
    keywords_text = "\n".join(chunk)
    prompt = PROMPT_TEMPLATE.format(
        business_name=ctx.get('business_name', ''),
        website=ctx.get('website', ''),
        value_proposition=ctx.get('value_proposition', ''),
        services_offered=ctx.get('services_offered', ''),
        services_not_offered=ctx.get('services_not_offered', ''),
        buyer_persona=ctx.get('buyer_persona', ''),
        competitors=ctx.get('competitors', ''),
        exclusion_terms=ctx.get('exclusion_terms', ''),
        aditional_instruccions=ctx.get('aditional_instruccions', ''),
        keyword_list=keywords_text
    )

    try:
        model = "gemini-3.1-flash-lite"
        response = client.models.generate_content(
            model=model,
            contents=[types.Content(role="user", parts=[types.Part.from_text(text=prompt)])],
            config=types.GenerateContentConfig(
                thinking_config=types.ThinkingConfig(thinking_level="MEDIUM"),
                temperature=0.1
            )
        )
        text_response = response.text
        text_response = re.sub(r'```json\n?', '', text_response)
        text_response = re.sub(r'```\n?', '', text_response)
        text_response = text_response.strip()

        try:
            return json.loads(text_response)
        except json.JSONDecodeError:
            logger.error(f"Failed to parse JSON response: {text_response[:200]}...")
            return []
    except Exception as e:
        logger.error(f"Error calling Gemini API: {str(e)}")
        return []

def run_pipeline_background(job_id: str, file_path: str, context: dict, test_mode: bool = False, test_size: int = 50):
    try:
        update_job_status(job_id, "processing", 5, "Cargando archivo...")
        if file_path.endswith('.csv'):
            df = pd.read_csv(file_path)
        else:
            df = pd.read_excel(file_path)
            
        # Test Mode Logic
        if test_mode:
            sample_size = min(test_size, len(df))
            df = df.sample(n=sample_size)
            update_job_status(job_id, "processing", 8, f"Modo Prueba Activo: Muestra aleatoria de {sample_size} filas seleccionada.")

        kw_col = detect_keyword_column(df)
        df[kw_col] = df[kw_col].fillna('')
        keywords_to_process = df[kw_col].astype(str).tolist()
        
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            update_job_status(job_id, "failed", 0, error="GEMINI_API_KEY is not set.")
            return

        client = genai.Client(api_key=api_key)
        all_results = []
        chunk_size = 50
        total_chunks = (len(keywords_to_process) + chunk_size - 1) // chunk_size

        for i in range(0, len(keywords_to_process), chunk_size):
            chunk = keywords_to_process[i:i+chunk_size]
            progress = 10 + int((i / len(keywords_to_process)) * 80)
            update_job_status(job_id, "processing", progress, f"Procesando bloque {i//chunk_size + 1}/{total_chunks}...")
            
            results = process_chunk(client, chunk, context)
            all_results.extend(results)

        update_job_status(job_id, "processing", 90, "Reconstruyendo archivo original...")
        result_dict = {str(item.get('keyword', '')).strip().lower(): item for item in all_results}

        df['Status'] = 'unknown'
        df['Intención de Búsqueda'] = ''
        df['Patrón Detectado'] = ''
        df['Razón Descarte'] = ''

        for idx, row in df.iterrows():
            kw = str(row[kw_col]).strip().lower()
            if kw in result_dict:
                res = result_dict[kw]
                status = res.get('status', 'unknown')
                df.at[idx, 'Status'] = status
                if status == 'kept':
                    df.at[idx, 'Intención de Búsqueda'] = res.get('intent', '')
                    df.at[idx, 'Patrón Detectado'] = res.get('pattern', '')
                elif status == 'discarded':
                    df.at[idx, 'Razón Descarte'] = res.get('reason', '')
            else:
                df.at[idx, 'Status'] = 'error/missing'
                df.at[idx, 'Razón Descarte'] = 'No procesado por el modelo'

        df_kept = df[df['Status'] == 'kept'].copy().drop(columns=['Status', 'Razón Descarte'])
        df_discarded = df[df['Status'] == 'discarded'].copy().drop(columns=['Status', 'Intención de Búsqueda', 'Patrón Detectado'])

        output_path = f"backend/outputs/{job_id}_cleaned.xlsx"
        with pd.ExcelWriter(output_path, engine='openpyxl') as writer:
            intents = ['Transaccional', 'Navegacional', 'Informacional', 'Comercial']
            
            for intent in intents:
                df_intent = df_kept[df_kept['Intención de Búsqueda'].str.contains(intent, case=False, na=False)]
                df_intent.to_excel(writer, sheet_name=intent, index=False)
            
            # En caso de que el modelo devuelva una intención no estándar
            df_others = df_kept[~df_kept['Intención de Búsqueda'].str.contains('Transaccional|Navegacional|Informacional|Comercial', case=False, na=False, regex=True)]
            if not df_others.empty:
                df_others.to_excel(writer, sheet_name='Otras', index=False)
                
            df_discarded.to_excel(writer, sheet_name='Keywords Descartadas', index=False)

        update_job_status(job_id, "completed", 100, "¡Procesamiento exitoso!", error=None)
        
    except Exception as e:
        logger.exception("Pipeline failed")
        update_job_status(job_id, "failed", 0, error=str(e))
