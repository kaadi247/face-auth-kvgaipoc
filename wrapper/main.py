from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="KVGAI Auth")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"status": "ok"}

# TODO: Implement /register endpoint
# @app.post("/register")
# def register():
#     pass

# TODO: Implement /login endpoint
# @app.post("/login")
# def login():
#     pass
