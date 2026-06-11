# KVGAI Face Authentication PoC

A reusable face authentication service built on top of ZepIris. Contains the Auth Wrapper (FastAPI) and Test Frontend (React).

## Prerequisites
Before you begin, ensure you have the following installed on your machine:
- **Docker Desktop**: For running the ZepIris API container.
- **Node.js**: For running the React frontend.
- **Python 3.12+**: For the FastAPI backend wrapper.
- **PostgreSQL**: For the relational database.

---

## 1. PostgreSQL Setup
The wrapper requires a local PostgreSQL database named `kvgai_auth` with a dedicated user.

### Mac
If you are using Postgres via Homebrew:
```bash
brew services start postgresql
psql postgres -c "CREATE DATABASE kvgai_auth;"
psql postgres -c "CREATE USER kvgai_user WITH PASSWORD 'kvgai_password';"
psql postgres -c "GRANT ALL PRIVILEGES ON DATABASE kvgai_auth TO kvgai_user;"
psql -d kvgai_auth -c "GRANT ALL ON SCHEMA public TO kvgai_user;"
```

### Windows
If using the official EnterpriseDB installer:
1. Open the **SQL Shell (psql)** from your Start menu.
2. Log in with your postgres superuser password.
3. Run the following commands:
```sql
CREATE DATABASE kvgai_auth;
CREATE USER kvgai_user WITH PASSWORD 'kvgai_password';
GRANT ALL PRIVILEGES ON DATABASE kvgai_auth TO kvgai_user;
\c kvgai_auth
GRANT ALL ON SCHEMA public TO kvgai_user;
```

### Linux (Ubuntu/Debian)
```bash
sudo systemctl start postgresql
sudo -u postgres psql -c "CREATE DATABASE kvgai_auth;"
sudo -u postgres psql -c "CREATE USER kvgai_user WITH PASSWORD 'kvgai_password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE kvgai_auth TO kvgai_user;"
sudo -u postgres psql -d kvgai_auth -c "GRANT ALL ON SCHEMA public TO kvgai_user;"
```

---

## 2. Wrapper Setup (FastAPI)

Navigate to the `wrapper/` directory and set up the Python environment.

### Mac & Linux
```bash
cd wrapper
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Windows
```cmd
cd wrapper
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

---

## 3. Frontend Setup (React)

The frontend is a standard Create React App setup and works the same across all platforms.

```bash
cd frontend
npm install
```

---

## 4. Environment Variables

> [!IMPORTANT]
> The `.env` files contain sensitive secrets and are purposely excluded from source control (`.gitignore`). You must obtain them from a teammate or create them manually.

### `wrapper/.env`
Create a `.env` file inside the `wrapper/` folder with the following keys:
```env
ZEPIRIS_URL=http://localhost:8000
ZEPIRIS_TENANT=kvgai_poc
JWT_SECRET=<your_secure_jwt_secret>
DATABASE_URL=postgresql://kvgai_user:kvgai_password@localhost:5432/kvgai_auth
```

---

## 5. Starting the Application

You will need **four** separate terminal windows to run the full stack locally:

1. **ZepIris API (Docker)**
   Start your ZepIris container on port 8000.
   ```bash
   docker run -p 8000:8000 zepiris-image
   ```
2. **PostgreSQL Service**
   Ensure the service is running in the background (e.g., `brew services start postgresql` or Windows Services).
3. **Backend Wrapper (FastAPI)**
   ```bash
   cd wrapper
   source .venv/bin/activate  # Or .venv\Scripts\activate on Windows
   uvicorn main:app --reload --host 0.0.0.0 --port 8080
   ```
4. **Frontend (React)**
   ```bash
   cd frontend
   npm start
   ```
   The React dev server will launch on `http://localhost:3000`.

---

## Known Notes & Considerations
- **Bcrypt Version Constraint:** The `bcrypt` package is pinned to version `3.2.2` in `requirements.txt`. This is a strict requirement to prevent compatibility bugs between newer `bcrypt` versions and `passlib`.
- **CORS:** The FastAPI wrapper is currently configured with `allow_origins=["*"]` for development ease. This must be restricted to production domains before deployment.
- **IQA Blur & Spoofing Checks:** The API utilizes ZepIris's Image Quality Assessment (IQA). Registration and login attempts will be strictly rejected with HTTP 422 errors if the image fails quality, blur, or liveness thresholds. The wrapper securely handles these failures and passes readable reasons to the React frontend.
