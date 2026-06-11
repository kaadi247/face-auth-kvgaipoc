import uuid
import httpx
from fastapi import HTTPException
from config import settings

async def enroll_face(user_id: str, image_bytes: bytes) -> dict:
    url = f"{settings.ZEPIRIS_URL}/v1/faces/insert"
    data = {
        "id": user_id,
        "tenant": settings.ZEPIRIS_TENANT
    }
    files = {
        "file": ("selfie.jpg", image_bytes, "image/jpeg")
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            response = await client.post(url, data=data, files=files)
            response.raise_for_status()
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(status_code=503, detail="ZepIris is unreachable") from e
        except httpx.HTTPStatusError as e:
            return e.response.json()

async def search_face(image_bytes: bytes) -> dict:
    url = f"{settings.ZEPIRIS_URL}/v1/faces/search"
    params = {
        "top_k": 1,
        "threshold": settings.SIMILARITY_THRESHOLD
    }
    data = {
        "id": f"query_{uuid.uuid4()}",
        "tenant": settings.ZEPIRIS_TENANT
    }
    files = {
        "file": ("selfie.jpg", image_bytes, "image/jpeg")
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            response = await client.post(url, params=params, data=data, files=files)
            response.raise_for_status()
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(status_code=503, detail="ZepIris is unreachable") from e
        except httpx.HTTPStatusError as e:
            return e.response.json()

async def delete_face(user_id: str) -> dict:
    url = f"{settings.ZEPIRIS_URL}/v1/faces/delete"
    params = {
        "id": user_id
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            response = await client.delete(url, params=params)
            response.raise_for_status()
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(status_code=503, detail="ZepIris is unreachable") from e
        except httpx.HTTPStatusError as e:
            return e.response.json()
