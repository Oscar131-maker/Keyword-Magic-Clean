FROM python:3.11-slim

# Install Node.js
RUN apt-get update && apt-get install -y curl && \
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && \
    apt-get install -y nodejs && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Install and build frontend
COPY frontend/package.json frontend/package-lock.json frontend/
RUN cd frontend && npm ci

COPY frontend/ frontend/
RUN cd frontend && npm run build

# Copy backend
COPY backend/ backend/

# Copy start script
COPY start.sh .
RUN sed -i 's/\r$//' start.sh && chmod +x start.sh

# Create runtime dirs
RUN mkdir -p backend/uploads backend/outputs backend/jobs

EXPOSE 8000

ENTRYPOINT ["/bin/bash"]
CMD ["start.sh"]
