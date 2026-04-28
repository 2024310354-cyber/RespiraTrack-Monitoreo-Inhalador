from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import psycopg2
from psycopg2.extras import RealDictCursor
import bcrypt
import uuid
from datetime import datetime, timedelta
import random
import string

app = FastAPI(title="RespiraTrack API", version="2.0.0")

app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

# --- CONEXIÓN A SUPABASE (POSTGRESQL) ---
DATABASE_URL = "postgresql://postgres:Cha4vo0328$@db.pwoqdgnhadotpwrugfbn.supabase.co:5432/postgres" # <-- ¡Pega tu enlace entre las comillas!

def get_db_connection():
    try:
        # sslmode='require' es obligatorio para conectarse a Supabase
        return psycopg2.connect(DATABASE_URL, sslmode='require')
    except Exception as e:
        print(f"Error de base de datos: {e}")
        raise HTTPException(status_code=500, detail="Error conectando a la base de datos de Supabase")

# --- MODELOS DE DATOS ---
class UsuarioLogin(BaseModel):
    email: str
    password: str

class UsuarioRegistro(BaseModel):
    name: str
    lastname: str
    phone: str
    age: int
    email: str
    password: str
    role: str
    acepto_terminos: bool

class Dispositivo(BaseModel):
    user_id: str
    serial: str
    is_active: bool

class ActivacionIoT(BaseModel):
    device_id: str

class VincularFamiliar(BaseModel):
    supervisor_id: str
    codigo: str

# --- NUEVOS MODELOS PARA DESVINCULAR ---
class DesvincularFamiliar(BaseModel):
    patient_id: str
    supervisor_id: str

class DesvincularDispositivo(BaseModel):
    user_id: str


# --- ENDPOINTS ---
@app.get("/")
def home():
    return {"mensaje": "API RespiraTrack Funcionando en Supabase 🚀"}

@app.post("/registro/")
def registrar_usuario(usuario: UsuarioRegistro):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT id FROM usuarios WHERE email = %s", (usuario.email,))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="El correo ya está registrado")

        user_id = str(uuid.uuid4())
        hashed_pw = bcrypt.hashpw(usuario.password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

        query = """INSERT INTO usuarios (id, name, lastname, phone, age, email, password_hash, role, acepto_terminos) 
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)"""
        cursor.execute(query, (user_id, usuario.name, usuario.lastname, usuario.phone, usuario.age, usuario.email, hashed_pw, usuario.role, usuario.acepto_terminos))
        conn.commit()
        return {"mensaje": "Usuario registrado exitosamente", "id": user_id}
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cursor.close()
        conn.close()

@app.post("/login/")
def login(usuario: UsuarioLogin):
    conn = get_db_connection()
    # RealDictCursor hace que los resultados salgan como diccionarios, igual que en MySQL
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    try:
        cursor.execute("SELECT id, name, lastname, email, password_hash, role, linked_patient_id FROM usuarios WHERE email = %s", (usuario.email,))
        user_db = cursor.fetchone()

        if not user_db or not bcrypt.checkpw(usuario.password.encode('utf-8'), user_db['password_hash'].encode('utf-8')):
            raise HTTPException(status_code=401, detail="Credenciales incorrectas")

        del user_db['password_hash']
        return {"mensaje": "Login exitoso", "usuario": user_db}
    finally:
        cursor.close()
        conn.close()

@app.get("/usuarios/{user_id}/dispositivo_activo/")
def obtener_dispositivo_activo(user_id: str):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    try:
        cursor.execute("SELECT id, serial FROM dispositivos WHERE user_id = %s AND is_active = TRUE LIMIT 1", (user_id,))
        disp = cursor.fetchone()
        return disp if disp else {}
    finally:
        cursor.close()
        conn.close()

@app.post("/dispositivos/")
def registrar_dispositivo(disp: Dispositivo):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("UPDATE dispositivos SET is_active = FALSE WHERE user_id = %s", (disp.user_id,))
        disp_id = str(uuid.uuid4())
        cursor.execute("INSERT INTO dispositivos (id, user_id, serial, is_active) VALUES (%s, %s, %s, %s)", 
                       (disp_id, disp.user_id, disp.serial, disp.is_active))
        conn.commit()
        return {"mensaje": "Dispositivo registrado", "id": disp_id, "serial": disp.serial}
    finally:
        cursor.close()
        conn.close()

# --- NUEVO ENDPOINT: DESVINCULAR DISPOSITIVO ---
@app.post("/dispositivos/desvincular/")
def desvincular_dispositivo(datos: DesvincularDispositivo):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("UPDATE dispositivos SET is_active = FALSE WHERE user_id = %s", (datos.user_id,))
        conn.commit()
        return {"mensaje": "Dispositivo desvinculado exitosamente"}
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cursor.close()
        conn.close()

@app.post("/activacion/")
def registrar_activacion_iot(datos: ActivacionIoT):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    try:
        cursor.execute("SELECT id, user_id FROM dispositivos WHERE id = %s AND is_active = TRUE", (datos.device_id,))
        disp = cursor.fetchone()
        if not disp:
            raise HTTPException(status_code=404, detail="Dispositivo no encontrado")

        act_id = str(uuid.uuid4())
        cursor.execute("INSERT INTO activaciones_iot (id, device_id, mensaje) VALUES (%s, %s, 'Dosis registrada')", (act_id, datos.device_id))
        conn.commit()

        hora_hace = datetime.now() - timedelta(hours=1)
        cursor.execute("SELECT count(*) as total FROM activaciones_iot WHERE device_id = %s AND fecha_activacion >= %s", (datos.device_id, hora_hace))
        conteos = cursor.fetchone()['total']
        
        alerta = False
        mensaje_alerta = ""
        
        if conteos > 4:
            alerta = True
            mensaje_alerta = "Uso excesivo detectado. Riesgo de crisis respiratoria."
            cursor.execute("INSERT INTO activaciones_iot (id, device_id, mensaje) VALUES (%s, %s, '🚨 CRISIS DETECTADA')", (str(uuid.uuid4()), datos.device_id))
            conn.commit()
            
        return {"id": act_id, "alerta": alerta, "mensaje": mensaje_alerta, "usos_recientes": conteos}
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cursor.close()
        conn.close()

@app.get("/usuarios/{user_id}/notificaciones/")
def obtener_notificaciones(user_id: str):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    try:
        query = """
            SELECT a.id, a.fecha_activacion, a.mensaje 
            FROM activaciones_iot a
            JOIN dispositivos d ON a.device_id = d.id
            WHERE d.user_id = %s
            ORDER BY a.fecha_activacion DESC
        """
        cursor.execute(query, (user_id,))
        return cursor.fetchall()
    finally:
        cursor.close()
        conn.close()

@app.post("/usuarios/{user_id}/generar_codigo/")
def generar_codigo(user_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        codigo = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
        cursor.execute("UPDATE usuarios SET link_code = %s WHERE id = %s", (codigo, user_id))
        conn.commit()
        return {"codigo": codigo}
    finally:
        cursor.close()
        conn.close()

@app.post("/vincular_familiar/")
def vincular_familiar(datos: VincularFamiliar):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    try:
        cursor.execute("SELECT id FROM usuarios WHERE link_code = %s AND role = 'patient'", (datos.codigo,))
        paciente = cursor.fetchone()
        if not paciente:
            raise HTTPException(status_code=404, detail="Código inválido")

        cursor.execute("UPDATE usuarios SET linked_patient_id = %s WHERE id = %s", (paciente['id'], datos.supervisor_id))
        conn.commit()
        return {"mensaje": "Vinculación exitosa"}
    finally:
        cursor.close()
        conn.close()

# --- NUEVO ENDPOINT: OBTENER LISTA DE FAMILIARES VINCULADOS ---
@app.get("/usuarios/{user_id}/familiares/")
def obtener_familiares(user_id: str):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    try:
        # Busca a todos los usuarios con rol 'supervisor' que tengan en 'linked_patient_id' el ID de este paciente
        cursor.execute("SELECT id, name, lastname, email, phone FROM usuarios WHERE linked_patient_id = %s AND role = 'supervisor'", (user_id,))
        return cursor.fetchall()
    finally:
        cursor.close()
        conn.close()

# --- NUEVO ENDPOINT: DESVINCULAR FAMILIAR ---
@app.post("/vincular_familiar/desvincular/")
def desvincular_familiar(datos: DesvincularFamiliar):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Borra el linked_patient_id del supervisor para "soltar" al paciente
        cursor.execute("UPDATE usuarios SET linked_patient_id = NULL WHERE id = %s AND linked_patient_id = %s", (datos.supervisor_id, datos.patient_id))
        conn.commit()
        return {"mensaje": "Familiar desvinculado exitosamente"}
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        cursor.close()
        conn.close()

@app.get("/supervisor/{supervisor_id}/paciente_info/")
def info_paciente(supervisor_id: str):
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)
    try:
        cursor.execute("SELECT linked_patient_id FROM usuarios WHERE id = %s", (supervisor_id,))
        user = cursor.fetchone()
        if not user or not user['linked_patient_id']:
            return {"vinculado": False}

        p_id = user['linked_patient_id']
        cursor.execute("SELECT id, name, lastname, email FROM usuarios WHERE id = %s", (p_id,))
        paciente = cursor.fetchone()

        cursor.execute("SELECT id FROM dispositivos WHERE user_id = %s AND is_active = TRUE", (p_id,))
        disp = cursor.fetchone()

        paciente['tiene_dispositivo'] = bool(disp)
        return {"vinculado": True, "paciente": paciente}
    finally:
        cursor.close()
        conn.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)