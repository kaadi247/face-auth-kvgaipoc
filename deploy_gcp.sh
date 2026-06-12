#!/bin/bash

# Exit immediately if a command exits with a non-zero status
set -e

echo "============================================="
echo "  Google Cloud Platform Deployment Automation"
echo "============================================="

# Configurable Variables
PROJECT_ID=$(gcloud config get-value project)
REGION="us-central1"
DB_INSTANCE_NAME="kvgai-postgres"
DB_PASSWORD="SuperSecurePassword123" # Change this!
GCS_BUCKET_NAME="zepiris-faces-${PROJECT_ID}"
JWT_SECRET_KEY=$(openssl rand -hex 32)
MILVUS_PORT=19530

echo "Using Project ID: ${PROJECT_ID}"
echo "Using Region: ${REGION}"

# 1. Enable Required Google Cloud APIs
echo "[1/6] Enabling Google Cloud APIs (continuing if already enabled)..."
gcloud services enable run.googleapis.com || echo "Warning: run.googleapis.com could not be enabled (it may already be enabled)."
gcloud services enable sqladmin.googleapis.com || echo "Warning: sqladmin.googleapis.com could not be enabled (it may already be enabled)."
gcloud services enable artifactregistry.googleapis.com || echo "Warning: artifactregistry.googleapis.com could not be enabled (it may already be enabled)."
gcloud services enable compute.googleapis.com || echo "Warning: compute.googleapis.com could not be enabled (it may already be enabled)."

# 2. Setup Google Cloud Storage Bucket for face images
echo "[2/6] Provisioning Google Cloud Storage Bucket..."
if gcloud storage buckets describe gs://${GCS_BUCKET_NAME} >/dev/null 2>&1; then
    echo "Bucket gs://${GCS_BUCKET_NAME} already exists."
else
    gcloud storage buckets create gs://${GCS_BUCKET_NAME} --location=${REGION}
fi

# Enable S3 Interoperability keys for GCS (to replace MinIO)
echo "Setting GCS to S3 compatibility mode..."
gcloud storage service-agent --project=${PROJECT_ID}

# 3. Create Artifact Registry Repository for Docker images
echo "[3/6] Setting up Artifact Registry..."
if gcloud artifacts repositories describe kvgai-docker-repo --location=${REGION} >/dev/null 2>&1; then
    echo "Artifact Registry repository already exists."
else
    gcloud artifacts repositories create kvgai-docker-repo \
        --repository-format=docker \
        --location=${REGION} \
        --description="KVGAI Face Auth Docker Repository"
fi

# Configure Docker auth
gcloud auth configure-docker ${REGION}-docker-pkg.dev --quiet

# 4. Provision Cloud SQL (PostgreSQL Instance)
echo "[4/6] Provisioning Cloud SQL (PostgreSQL)..."
if gcloud sql instances describe ${DB_INSTANCE_NAME} >/dev/null 2>&1; then
    echo "Database instance ${DB_INSTANCE_NAME} already exists."
else
    gcloud sql instances create ${DB_INSTANCE_NAME} \
        --database-version=POSTGRES_15 \
        --tier=db-f1-micro \
        --region=${REGION} \
        --root-password=${DB_PASSWORD}
        
    gcloud sql databases create kvgai_auth --instance=${DB_INSTANCE_NAME}
    gcloud sql users create kvgai_user --instance=${DB_INSTANCE_NAME} --password=${DB_PASSWORD}
fi

# Retrieve Database IP
DB_IP=$(gcloud sql instances describe ${DB_INSTANCE_NAME} --format="value(ipAddresses[0].ipAddress)")
echo "Database IP: ${DB_IP}"

# 5. Build and Push Containers to Artifact Registry
echo "[5/6] Building and pushing container images..."

# Build ML Inference
docker build -f ZepEngine/zepiris/ml_inference.Dockerfile -t ${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/ml-inference:latest ZepEngine/zepiris/
docker push ${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/ml-inference:latest

# Build ZepIris API
docker build -f ZepEngine/zepiris/Dockerfile -t ${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/zepiris-api:latest ZepEngine/zepiris/
docker push ${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/zepiris-api:latest

# Build Wrapper
docker build -t ${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/auth-wrapper:latest wrapper/
docker push ${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/auth-wrapper:latest

# 6. Deploy to Google Cloud Run
echo "[6/6] Deploying services to Cloud Run..."

# Deploy ML Inference
gcloud run deploy ml-inference \
    --image=${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/ml-inference:latest \
    --region=${REGION} \
    --platform=managed \
    --memory=2Gi \
    --cpu=2 \
    --no-allow-unauthenticated

ML_URL=$(gcloud run services describe ml-inference --region=${REGION} --format="value(status.url)")

# Deploy ZepIris Main API (Placeholder values for GCS Access/Secret keys)
# Note: In production, generate GCS S3-interoperability credentials in Cloud Storage Settings and pass them
gcloud run deploy zepiris-api \
    --image=${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/zepiris-api:latest \
    --region=${REGION} \
    --platform=managed \
    --allow-unauthenticated \
    --set-env-vars="MILVUS_HOST=CHANGE_TO_MILVUS_VM_IP,MILVUS_PORT=19530,MINIO_ENDPOINT=storage.googleapis.com,MINIO_ACCESS_KEY=GCS_ACCESS_KEY,MINIO_SECRET_KEY=GCS_SECRET_KEY,MINIO_BUCKET=${GCS_BUCKET_NAME},ZEPIRIS_ML_INFERENCE_SERVICE_URL=${ML_URL}"

API_URL=$(gcloud run services describe zepiris-api --region=${REGION} --format="value(status.url)")

# Deploy FastAPI wrapper
gcloud run deploy auth-wrapper \
    --image=${REGION}-docker-pkg.dev/${PROJECT_ID}/kvgai-docker-repo/auth-wrapper:latest \
    --region=${REGION} \
    --platform=managed \
    --allow-unauthenticated \
    --set-env-vars="ZEPIRIS_URL=${API_URL},ZEPIRIS_TENANT=kvgai_poc,JWT_SECRET=${JWT_SECRET_KEY},DATABASE_URL=postgresql://kvgai_user:${DB_PASSWORD}@${DB_IP}:5432/kvgai_auth"

WRAPPER_URL=$(gcloud run services describe auth-wrapper --region=${REGION} --format="value(status.url)")

echo "============================================="
echo "Deployment Completed!"
echo "ML Inference URL: ${ML_URL}"
echo "ZepIris Main API URL: ${API_URL}"
echo "FastAPI Wrapper URL: ${WRAPPER_URL}"
echo "============================================="
