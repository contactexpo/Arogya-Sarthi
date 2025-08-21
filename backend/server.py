from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Form
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import base64
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Install emergentintegrations if not already installed
try:
    from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
except ImportError:
    print("emergentintegrations not found. Installing...")
    import subprocess
    subprocess.run(["pip", "install", "emergentintegrations", "--extra-index-url", "https://d33sy5i8bnduwe.cloudfront.net/simple/"])
    from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

# Models
class Patient(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    age: Optional[int] = None
    gender: Optional[str] = None
    address: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PatientCreate(BaseModel):
    name: str
    phone: str
    age: Optional[int] = None
    gender: Optional[str] = None
    address: Optional[str] = None

class Doctor(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    specialization: Optional[str] = None
    clinic_name: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DoctorCreate(BaseModel):
    name: str
    phone: str
    specialization: Optional[str] = None
    clinic_name: Optional[str] = None

class Medicine(BaseModel):
    name: str
    dosage: str
    frequency: str
    duration: str
    instructions: Optional[str] = None

class Prescription(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    doctor_id: str
    patient_id: str
    prescription_image: Optional[str] = None  # base64 encoded image
    drawing_data: Optional[str] = None  # Canvas drawing data
    medicines: List[Medicine] = []
    ai_parsed_text: Optional[str] = None
    symptoms: Optional[str] = None
    diagnosis: Optional[str] = None
    follow_up_date: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PrescriptionCreate(BaseModel):
    doctor_id: str
    patient_id: str
    prescription_image: Optional[str] = None
    drawing_data: Optional[str] = None
    symptoms: Optional[str] = None
    diagnosis: Optional[str] = None
    follow_up_date: Optional[str] = None

class Reminder(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    prescription_id: str
    patient_id: str
    medicine_name: str
    dosage: str
    frequency: str
    next_reminder: datetime
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Helper Functions
def prepare_for_mongo(data):
    if isinstance(data, dict):
        if 'created_at' in data and isinstance(data['created_at'], datetime):
            data['created_at'] = data['created_at'].isoformat()
        if 'updated_at' in data and isinstance(data['updated_at'], datetime):
            data['updated_at'] = data['updated_at'].isoformat()
        if 'next_reminder' in data and isinstance(data['next_reminder'], datetime):
            data['next_reminder'] = data['next_reminder'].isoformat()
    return data

def parse_from_mongo(item):
    if isinstance(item, dict):
        if 'created_at' in item and isinstance(item['created_at'], str):
            item['created_at'] = datetime.fromisoformat(item['created_at'])
        if 'updated_at' in item and isinstance(item['updated_at'], str):
            item['updated_at'] = datetime.fromisoformat(item['updated_at'])
        if 'next_reminder' in item and isinstance(item['next_reminder'], str):
            item['next_reminder'] = datetime.fromisoformat(item['next_reminder'])
    return item

# AI Prescription Parsing
async def parse_prescription_with_ai(image_base64: str) -> dict:
    """Parse prescription image using AI to extract medicines, dosages, and instructions"""
    try:
        # Get API key from environment
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            raise HTTPException(status_code=500, detail="AI service not configured")
        
        # Initialize AI chat
        chat = LlmChat(
            api_key=api_key,
            session_id=f"prescription-parsing-{uuid.uuid4()}",
            system_message="""You are a medical prescription parsing expert. Analyze the prescription image and extract structured information.

Your task:
1. Extract all medicines mentioned
2. Extract dosage (e.g., 500mg, 1 tablet)
3. Extract frequency (e.g., twice daily, 1-0-1, after meals)
4. Extract duration (e.g., 5 days, 2 weeks)
5. Extract any special instructions
6. Extract symptoms if mentioned
7. Extract diagnosis if mentioned

Respond ONLY in this JSON format:
{
  "medicines": [
    {
      "name": "medicine name",
      "dosage": "dosage amount",
      "frequency": "how often to take",
      "duration": "how long to take",
      "instructions": "special instructions"
    }
  ],
  "symptoms": "patient symptoms if mentioned",
  "diagnosis": "diagnosis if mentioned",
  "additional_notes": "any other relevant information"
}"""
        ).with_model("anthropic", "claude-sonnet-4-20250514")
        
        # Create image content
        image_content = ImageContent(image_base64=image_base64)
        
        # Create message
        message = UserMessage(
            text="Please analyze this prescription image and extract all the medical information in the required JSON format.",
            file_contents=[image_content]
        )
        
        # Get AI response
        response = await chat.send_message(message)
        
        # Parse JSON response
        try:
            parsed_data = json.loads(response)
            return parsed_data
        except json.JSONDecodeError:
            # If response is not valid JSON, return raw text
            return {
                "ai_parsed_text": response,
                "medicines": [],
                "symptoms": None,
                "diagnosis": None
            }
            
    except Exception as e:
        logging.error(f"AI parsing error: {str(e)}")
        return {
            "error": f"AI parsing failed: {str(e)}",
            "medicines": [],
            "symptoms": None,
            "diagnosis": None
        }

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Arogya Sarthi API - Smart Prescription Pad"}

# Doctor Routes
@api_router.post("/doctors", response_model=Doctor)
async def create_doctor(doctor: DoctorCreate):
    doctor_dict = doctor.dict()
    doctor_obj = Doctor(**doctor_dict)
    doctor_data = prepare_for_mongo(doctor_obj.dict())
    await db.doctors.insert_one(doctor_data)
    return doctor_obj

@api_router.get("/doctors", response_model=List[Doctor])
async def get_doctors():
    doctors = await db.doctors.find().to_list(1000)
    return [Doctor(**parse_from_mongo(doctor)) for doctor in doctors]

@api_router.get("/doctors/{doctor_id}", response_model=Doctor)
async def get_doctor(doctor_id: str):
    doctor = await db.doctors.find_one({"id": doctor_id})
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return Doctor(**parse_from_mongo(doctor))

# Patient Routes
@api_router.post("/patients", response_model=Patient)
async def create_patient(patient: PatientCreate):
    patient_dict = patient.dict()
    patient_obj = Patient(**patient_dict)
    patient_data = prepare_for_mongo(patient_obj.dict())
    await db.patients.insert_one(patient_data)
    return patient_obj

@api_router.get("/patients", response_model=List[Patient])
async def get_patients():
    patients = await db.patients.find().to_list(1000)
    return [Patient(**parse_from_mongo(patient)) for patient in patients]

@api_router.get("/patients/{patient_id}", response_model=Patient)
async def get_patient(patient_id: str):
    patient = await db.patients.find_one({"id": patient_id})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return Patient(**parse_from_mongo(patient))

@api_router.get("/patients/search/{phone}", response_model=List[Patient])
async def search_patients_by_phone(phone: str):
    patients = await db.patients.find({"phone": {"$regex": phone, "$options": "i"}}).to_list(100)
    return [Patient(**parse_from_mongo(patient)) for patient in patients]

# Prescription Routes
@api_router.post("/prescriptions", response_model=Prescription)
async def create_prescription(prescription: PrescriptionCreate):
    prescription_dict = prescription.dict()
    prescription_obj = Prescription(**prescription_dict)
    
    # If image provided, parse with AI
    if prescription.prescription_image:
        try:
            ai_result = await parse_prescription_with_ai(prescription.prescription_image)
            
            # Update prescription with AI results
            if "medicines" in ai_result and ai_result["medicines"]:
                prescription_obj.medicines = [Medicine(**med) for med in ai_result["medicines"]]
            
            if "symptoms" in ai_result and ai_result["symptoms"]:
                prescription_obj.symptoms = ai_result["symptoms"]
                
            if "diagnosis" in ai_result and ai_result["diagnosis"]:
                prescription_obj.diagnosis = ai_result["diagnosis"]
                
            prescription_obj.ai_parsed_text = ai_result.get("additional_notes", "")
            
        except Exception as e:
            logging.error(f"AI parsing failed: {str(e)}")
            prescription_obj.ai_parsed_text = f"AI parsing failed: {str(e)}"
    
    prescription_data = prepare_for_mongo(prescription_obj.dict())
    await db.prescriptions.insert_one(prescription_data)
    return prescription_obj

@api_router.get("/prescriptions", response_model=List[Prescription])
async def get_prescriptions():
    prescriptions = await db.prescriptions.find().to_list(1000)
    return [Prescription(**parse_from_mongo(prescription)) for prescription in prescriptions]

@api_router.get("/prescriptions/patient/{patient_id}", response_model=List[Prescription])
async def get_patient_prescriptions(patient_id: str):
    prescriptions = await db.prescriptions.find({"patient_id": patient_id}).to_list(1000)
    return [Prescription(**parse_from_mongo(prescription)) for prescription in prescriptions]

@api_router.get("/prescriptions/doctor/{doctor_id}", response_model=List[Prescription])
async def get_doctor_prescriptions(doctor_id: str):
    prescriptions = await db.prescriptions.find({"doctor_id": doctor_id}).to_list(1000)
    return [Prescription(**parse_from_mongo(prescription)) for prescription in prescriptions]

# Reminder Routes
@api_router.post("/reminders", response_model=Reminder)
async def create_reminder(reminder: Reminder):
    reminder_data = prepare_for_mongo(reminder.dict())
    await db.reminders.insert_one(reminder_data)
    return reminder

@api_router.get("/reminders/patient/{patient_id}", response_model=List[Reminder])
async def get_patient_reminders(patient_id: str):
    reminders = await db.reminders.find({"patient_id": patient_id, "is_active": True}).to_list(1000)
    return [Reminder(**parse_from_mongo(reminder)) for reminder in reminders]

# Test AI parsing endpoint
@api_router.post("/test-ai-parsing")
async def test_ai_parsing(image_base64: str = Form(...)):
    """Test endpoint for AI prescription parsing"""
    try:
        result = await parse_prescription_with_ai(image_base64)
        return {"success": True, "result": result}
    except Exception as e:
        return {"success": False, "error": str(e)}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()