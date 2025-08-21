#!/usr/bin/env python3
"""
Comprehensive Backend API Tests for Arogya Sarthi
Tests all backend APIs including Patient Management, Doctor Management, 
Prescription Storage with AI Parsing, and Medication Reminders
"""

import requests
import json
import base64
import uuid
from datetime import datetime, timezone
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv('/app/frontend/.env')

# Get backend URL from environment
BACKEND_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://docpad-digital.preview.emergentagent.com')
API_BASE = f"{BACKEND_URL}/api"

print(f"Testing backend at: {API_BASE}")

class ArogyaSarthiTester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = {
            'patient_management': {'passed': 0, 'failed': 0, 'errors': []},
            'doctor_management': {'passed': 0, 'failed': 0, 'errors': []},
            'prescription_apis': {'passed': 0, 'failed': 0, 'errors': []},
            'medication_reminders': {'passed': 0, 'failed': 0, 'errors': []},
            'ai_integration': {'passed': 0, 'failed': 0, 'errors': []}
        }
        self.created_entities = {
            'patients': [],
            'doctors': [],
            'prescriptions': [],
            'reminders': []
        }

    def log_result(self, category, test_name, success, error_msg=None):
        """Log test result"""
        if success:
            self.test_results[category]['passed'] += 1
            print(f"✅ {test_name}")
        else:
            self.test_results[category]['failed'] += 1
            self.test_results[category]['errors'].append(f"{test_name}: {error_msg}")
            print(f"❌ {test_name}: {error_msg}")

    def test_api_health(self):
        """Test if API is accessible"""
        print("\n🔍 Testing API Health...")
        try:
            response = self.session.get(f"{API_BASE}/")
            if response.status_code == 200:
                print("✅ API is accessible")
                return True
            else:
                print(f"❌ API health check failed: {response.status_code}")
                return False
        except Exception as e:
            print(f"❌ API health check failed: {str(e)}")
            return False

    def test_patient_management(self):
        """Test Patient Management APIs"""
        print("\n🏥 Testing Patient Management APIs...")
        
        # Test 1: Create patient with valid data
        try:
            patient_data = {
                "name": "Priya Sharma",
                "phone": "9876543210",
                "age": 28,
                "gender": "Female",
                "address": "123 MG Road, Bangalore, Karnataka"
            }
            response = self.session.post(f"{API_BASE}/patients", json=patient_data)
            if response.status_code == 200:
                patient = response.json()
                self.created_entities['patients'].append(patient['id'])
                self.log_result('patient_management', 'Create patient with valid data', True)
            else:
                self.log_result('patient_management', 'Create patient with valid data', False, 
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('patient_management', 'Create patient with valid data', False, str(e))

        # Test 2: Create patient with minimal data
        try:
            minimal_patient = {
                "name": "Amit Kumar",
                "phone": "9123456789"
            }
            response = self.session.post(f"{API_BASE}/patients", json=minimal_patient)
            if response.status_code == 200:
                patient = response.json()
                self.created_entities['patients'].append(patient['id'])
                self.log_result('patient_management', 'Create patient with minimal data', True)
            else:
                self.log_result('patient_management', 'Create patient with minimal data', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('patient_management', 'Create patient with minimal data', False, str(e))

        # Test 3: Get all patients
        try:
            response = self.session.get(f"{API_BASE}/patients")
            if response.status_code == 200:
                patients = response.json()
                if isinstance(patients, list) and len(patients) > 0:
                    self.log_result('patient_management', 'Get all patients', True)
                else:
                    self.log_result('patient_management', 'Get all patients', False, "No patients returned")
            else:
                self.log_result('patient_management', 'Get all patients', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('patient_management', 'Get all patients', False, str(e))

        # Test 4: Search patient by phone
        try:
            response = self.session.get(f"{API_BASE}/patients/search/9876543210")
            if response.status_code == 200:
                patients = response.json()
                if isinstance(patients, list):
                    self.log_result('patient_management', 'Search patient by phone', True)
                else:
                    self.log_result('patient_management', 'Search patient by phone', False, "Invalid response format")
            else:
                self.log_result('patient_management', 'Search patient by phone', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('patient_management', 'Search patient by phone', False, str(e))

        # Test 5: Get patient by ID
        if self.created_entities['patients']:
            try:
                patient_id = self.created_entities['patients'][0]
                response = self.session.get(f"{API_BASE}/patients/{patient_id}")
                if response.status_code == 200:
                    patient = response.json()
                    if 'id' in patient and patient['id'] == patient_id:
                        self.log_result('patient_management', 'Get patient by ID', True)
                    else:
                        self.log_result('patient_management', 'Get patient by ID', False, "Patient ID mismatch")
                else:
                    self.log_result('patient_management', 'Get patient by ID', False,
                                  f"Status: {response.status_code}, Response: {response.text}")
            except Exception as e:
                self.log_result('patient_management', 'Get patient by ID', False, str(e))

    def test_doctor_management(self):
        """Test Doctor Management APIs"""
        print("\n👨‍⚕️ Testing Doctor Management APIs...")
        
        # Test 1: Create doctor
        try:
            doctor_data = {
                "name": "Dr. Rajesh Kumar",
                "phone": "9988776655",
                "specialization": "General Medicine",
                "clinic_name": "Kumar Medical Center"
            }
            response = self.session.post(f"{API_BASE}/doctors", json=doctor_data)
            if response.status_code == 200:
                doctor = response.json()
                self.created_entities['doctors'].append(doctor['id'])
                self.log_result('doctor_management', 'Create doctor', True)
            else:
                self.log_result('doctor_management', 'Create doctor', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('doctor_management', 'Create doctor', False, str(e))

        # Test 2: Get all doctors
        try:
            response = self.session.get(f"{API_BASE}/doctors")
            if response.status_code == 200:
                doctors = response.json()
                if isinstance(doctors, list):
                    self.log_result('doctor_management', 'Get all doctors', True)
                else:
                    self.log_result('doctor_management', 'Get all doctors', False, "Invalid response format")
            else:
                self.log_result('doctor_management', 'Get all doctors', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('doctor_management', 'Get all doctors', False, str(e))

        # Test 3: Get doctor by ID
        if self.created_entities['doctors']:
            try:
                doctor_id = self.created_entities['doctors'][0]
                response = self.session.get(f"{API_BASE}/doctors/{doctor_id}")
                if response.status_code == 200:
                    doctor = response.json()
                    if 'id' in doctor and doctor['id'] == doctor_id:
                        self.log_result('doctor_management', 'Get doctor by ID', True)
                    else:
                        self.log_result('doctor_management', 'Get doctor by ID', False, "Doctor ID mismatch")
                else:
                    self.log_result('doctor_management', 'Get doctor by ID', False,
                                  f"Status: {response.status_code}, Response: {response.text}")
            except Exception as e:
                self.log_result('doctor_management', 'Get doctor by ID', False, str(e))

    def create_sample_prescription_image(self):
        """Create a sample base64 encoded prescription image for testing"""
        # Create a simple text-based "prescription" as base64
        prescription_text = """
        Dr. Rajesh Kumar
        Kumar Medical Center
        
        Patient: Priya Sharma
        Date: 2025-01-27
        
        Rx:
        1. Paracetamol 500mg - 1 tablet twice daily after meals - 5 days
        2. Amoxicillin 250mg - 1 capsule three times daily - 7 days
        3. Crocin 650mg - 1 tablet when fever - as needed
        
        Symptoms: Fever, headache, body ache
        Diagnosis: Viral fever
        
        Follow up after 3 days if symptoms persist.
        """
        # Convert to base64
        return base64.b64encode(prescription_text.encode()).decode()

    def test_prescription_apis(self):
        """Test Prescription APIs"""
        print("\n📋 Testing Prescription APIs...")
        
        # Ensure we have doctor and patient for testing
        if not self.created_entities['doctors'] or not self.created_entities['patients']:
            print("❌ Cannot test prescriptions - missing doctor or patient data")
            return

        doctor_id = self.created_entities['doctors'][0]
        patient_id = self.created_entities['patients'][0]

        # Test 1: Create prescription without AI parsing
        try:
            prescription_data = {
                "doctor_id": doctor_id,
                "patient_id": patient_id,
                "symptoms": "Fever, headache, body ache",
                "diagnosis": "Viral fever",
                "follow_up_date": "2025-01-30"
            }
            response = self.session.post(f"{API_BASE}/prescriptions", json=prescription_data)
            if response.status_code == 200:
                prescription = response.json()
                self.created_entities['prescriptions'].append(prescription['id'])
                self.log_result('prescription_apis', 'Create prescription without AI', True)
            else:
                self.log_result('prescription_apis', 'Create prescription without AI', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('prescription_apis', 'Create prescription without AI', False, str(e))

        # Test 2: Create prescription with AI parsing
        try:
            sample_image = self.create_sample_prescription_image()
            prescription_data = {
                "doctor_id": doctor_id,
                "patient_id": patient_id,
                "prescription_image": sample_image,
                "symptoms": "Fever, headache",
                "diagnosis": "Viral infection"
            }
            response = self.session.post(f"{API_BASE}/prescriptions", json=prescription_data)
            if response.status_code == 200:
                prescription = response.json()
                self.created_entities['prescriptions'].append(prescription['id'])
                # Check if AI parsing worked
                if prescription.get('ai_parsed_text') or prescription.get('medicines'):
                    self.log_result('ai_integration', 'AI prescription parsing', True)
                else:
                    self.log_result('ai_integration', 'AI prescription parsing', False, "No AI parsing results")
                self.log_result('prescription_apis', 'Create prescription with AI', True)
            else:
                self.log_result('prescription_apis', 'Create prescription with AI', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('prescription_apis', 'Create prescription with AI', False, str(e))

        # Test 3: Get all prescriptions
        try:
            response = self.session.get(f"{API_BASE}/prescriptions")
            if response.status_code == 200:
                prescriptions = response.json()
                if isinstance(prescriptions, list):
                    self.log_result('prescription_apis', 'Get all prescriptions', True)
                else:
                    self.log_result('prescription_apis', 'Get all prescriptions', False, "Invalid response format")
            else:
                self.log_result('prescription_apis', 'Get all prescriptions', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('prescription_apis', 'Get all prescriptions', False, str(e))

        # Test 4: Get prescriptions by patient
        try:
            response = self.session.get(f"{API_BASE}/prescriptions/patient/{patient_id}")
            if response.status_code == 200:
                prescriptions = response.json()
                if isinstance(prescriptions, list):
                    self.log_result('prescription_apis', 'Get prescriptions by patient', True)
                else:
                    self.log_result('prescription_apis', 'Get prescriptions by patient', False, "Invalid response format")
            else:
                self.log_result('prescription_apis', 'Get prescriptions by patient', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('prescription_apis', 'Get prescriptions by patient', False, str(e))

        # Test 5: Get prescriptions by doctor
        try:
            response = self.session.get(f"{API_BASE}/prescriptions/doctor/{doctor_id}")
            if response.status_code == 200:
                prescriptions = response.json()
                if isinstance(prescriptions, list):
                    self.log_result('prescription_apis', 'Get prescriptions by doctor', True)
                else:
                    self.log_result('prescription_apis', 'Get prescriptions by doctor', False, "Invalid response format")
            else:
                self.log_result('prescription_apis', 'Get prescriptions by doctor', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('prescription_apis', 'Get prescriptions by doctor', False, str(e))

    def test_medication_reminders(self):
        """Test Medication Reminder APIs"""
        print("\n⏰ Testing Medication Reminder APIs...")
        
        if not self.created_entities['patients'] or not self.created_entities['prescriptions']:
            print("❌ Cannot test reminders - missing patient or prescription data")
            return

        patient_id = self.created_entities['patients'][0]
        prescription_id = self.created_entities['prescriptions'][0] if self.created_entities['prescriptions'] else str(uuid.uuid4())

        # Test 1: Create reminder
        try:
            reminder_data = {
                "id": str(uuid.uuid4()),
                "prescription_id": prescription_id,
                "patient_id": patient_id,
                "medicine_name": "Paracetamol 500mg",
                "dosage": "1 tablet",
                "frequency": "twice daily",
                "next_reminder": datetime.now(timezone.utc).isoformat(),
                "is_active": True
            }
            response = self.session.post(f"{API_BASE}/reminders", json=reminder_data)
            if response.status_code == 200:
                reminder = response.json()
                self.created_entities['reminders'].append(reminder['id'])
                self.log_result('medication_reminders', 'Create reminder', True)
            else:
                self.log_result('medication_reminders', 'Create reminder', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('medication_reminders', 'Create reminder', False, str(e))

        # Test 2: Get patient reminders
        try:
            response = self.session.get(f"{API_BASE}/reminders/patient/{patient_id}")
            if response.status_code == 200:
                reminders = response.json()
                if isinstance(reminders, list):
                    self.log_result('medication_reminders', 'Get patient reminders', True)
                else:
                    self.log_result('medication_reminders', 'Get patient reminders', False, "Invalid response format")
            else:
                self.log_result('medication_reminders', 'Get patient reminders', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('medication_reminders', 'Get patient reminders', False, str(e))

    def test_ai_integration_directly(self):
        """Test AI integration directly"""
        print("\n🤖 Testing AI Integration...")
        
        try:
            sample_image = self.create_sample_prescription_image()
            response = self.session.post(f"{API_BASE}/test-ai-parsing", data={"image_base64": sample_image})
            if response.status_code == 200:
                result = response.json()
                if result.get('success'):
                    self.log_result('ai_integration', 'Direct AI parsing test', True)
                else:
                    self.log_result('ai_integration', 'Direct AI parsing test', False, 
                                  result.get('error', 'Unknown error'))
            else:
                self.log_result('ai_integration', 'Direct AI parsing test', False,
                              f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result('ai_integration', 'Direct AI parsing test', False, str(e))

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Arogya Sarthi Backend API Tests...")
        print("=" * 60)
        
        # Check API health first
        if not self.test_api_health():
            print("❌ API is not accessible. Stopping tests.")
            return
        
        # Run all test suites
        self.test_patient_management()
        self.test_doctor_management()
        self.test_prescription_apis()
        self.test_medication_reminders()
        self.test_ai_integration_directly()
        
        # Print summary
        self.print_summary()

    def print_summary(self):
        """Print test summary"""
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        total_passed = 0
        total_failed = 0
        
        for category, results in self.test_results.items():
            passed = results['passed']
            failed = results['failed']
            total_passed += passed
            total_failed += failed
            
            status = "✅" if failed == 0 else "❌"
            print(f"{status} {category.replace('_', ' ').title()}: {passed} passed, {failed} failed")
            
            if results['errors']:
                for error in results['errors']:
                    print(f"   • {error}")
        
        print("-" * 60)
        print(f"🎯 OVERALL: {total_passed} passed, {total_failed} failed")
        
        if total_failed == 0:
            print("🎉 All tests passed! Backend APIs are working correctly.")
        else:
            print(f"⚠️  {total_failed} tests failed. Please check the errors above.")
        
        print("=" * 60)

if __name__ == "__main__":
    tester = ArogyaSarthiTester()
    tester.run_all_tests()