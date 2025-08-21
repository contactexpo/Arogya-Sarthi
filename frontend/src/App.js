import React, { useState, useEffect } from "react";
import "./App.css";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Canvas Drawing Component for Digital Prescription Pad
const DrawingCanvas = ({ onDrawingChange, canvasData }) => {
  const [isDrawing, setIsDrawing] = useState(false);
  const [canvas, setCanvas] = useState(null);
  const [context, setContext] = useState(null);

  useEffect(() => {
    const canvasElement = document.getElementById('prescription-canvas');
    if (canvasElement) {
      const ctx = canvasElement.getContext('2d');
      setCanvas(canvasElement);
      setContext(ctx);
      
      // Set up canvas
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      
      // Load existing drawing if provided
      if (canvasData) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0);
        };
        img.src = canvasData;
      }
    }
  }, [canvasData]);

  const startDrawing = (e) => {
    if (!context) return;
    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    context.beginPath();
    context.moveTo(x, y);
  };

  const draw = (e) => {
    if (!isDrawing || !context) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    context.lineTo(x, y);
    context.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing || !context) return;
    setIsDrawing(false);
    context.closePath();
    
    // Convert canvas to base64 and notify parent
    if (onDrawingChange) {
      const imageData = canvas.toDataURL();
      onDrawingChange(imageData);
    }
  };

  const clearCanvas = () => {
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (onDrawingChange) {
      onDrawingChange(null);
    }
  };

  return (
    <div className="drawing-canvas-container">
      <div className="canvas-tools mb-4">
        <button
          onClick={clearCanvas}
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition-colors"
        >
          Clear Canvas
        </button>
      </div>
      <canvas
        id="prescription-canvas"
        width={800}
        height={600}
        className="border-2 border-gray-300 bg-white cursor-crosshair rounded-lg shadow-md"
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
      />
    </div>
  );
};

// Doctor Dashboard Component
const DoctorDashboard = () => {
  const [currentDoctor, setCurrentDoctor] = useState(null);
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [showNewPrescription, setShowNewPrescription] = useState(false);
  const [drawingData, setDrawingData] = useState(null);
  const [searchPhone, setSearchPhone] = useState('');
  
  // New prescription form
  const [newPrescription, setNewPrescription] = useState({
    symptoms: '',
    diagnosis: '',
    follow_up_date: ''
  });

  useEffect(() => {
    loadDoctors();
    loadPatients();
  }, []);

  const loadDoctors = async () => {
    try {
      const response = await axios.get(`${API}/doctors`);
      if (response.data.length > 0) {
        setCurrentDoctor(response.data[0]); // Use first doctor for demo
      }
    } catch (error) {
      console.error('Failed to load doctors:', error);
    }
  };

  const loadPatients = async () => {
    try {
      const response = await axios.get(`${API}/patients`);
      setPatients(response.data);
    } catch (error) {
      console.error('Failed to load patients:', error);
    }
  };

  const searchPatients = async () => {
    if (!searchPhone.trim()) {
      loadPatients();
      return;
    }
    
    try {
      const response = await axios.get(`${API}/patients/search/${searchPhone}`);
      setPatients(response.data);
    } catch (error) {
      console.error('Failed to search patients:', error);
    }
  };

  const loadPatientPrescriptions = async (patientId) => {
    try {
      const response = await axios.get(`${API}/prescriptions/patient/${patientId}`);
      setPrescriptions(response.data);
    } catch (error) {
      console.error('Failed to load prescriptions:', error);
    }
  };

  const selectPatient = (patient) => {
    setSelectedPatient(patient);
    loadPatientPrescriptions(patient.id);
  };

  const createPrescription = async () => {
    if (!selectedPatient || !currentDoctor) {
      alert('Please select a patient first');
      return;
    }

    try {
      const prescriptionData = {
        doctor_id: currentDoctor.id,
        patient_id: selectedPatient.id,
        prescription_image: drawingData,
        drawing_data: drawingData,
        symptoms: newPrescription.symptoms,
        diagnosis: newPrescription.diagnosis,
        follow_up_date: newPrescription.follow_up_date
      };

      await axios.post(`${API}/prescriptions`, prescriptionData);
      
      alert('Prescription created successfully!');
      setShowNewPrescription(false);
      setDrawingData(null);
      setNewPrescription({ symptoms: '', diagnosis: '', follow_up_date: '' });
      
      // Reload prescriptions
      loadPatientPrescriptions(selectedPatient.id);
      
    } catch (error) {
      console.error('Failed to create prescription:', error);
      alert('Failed to create prescription. Please try again.');
    }
  };

  return (
    <div className="doctor-dashboard p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="header mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">
          🩺 Arogya Sarthi - Doctor Dashboard
        </h1>
        {currentDoctor && (
          <p className="text-gray-600">Welcome, Dr. {currentDoctor.name}</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Patient List */}
        <div className="patient-list bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Patient Search</h2>
          
          <div className="search-section mb-4">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Search by phone number"
                className="flex-1 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={searchPhone}
                onChange={(e) => setSearchPhone(e.target.value)}
              />
              <button
                onClick={searchPatients}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
              >
                Search
              </button>
            </div>
          </div>

          <div className="patients-list max-h-96 overflow-y-auto">
            {patients.map((patient) => (
              <div
                key={patient.id}
                className={`patient-item p-3 border rounded mb-2 cursor-pointer transition-colors ${
                  selectedPatient?.id === patient.id 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
                onClick={() => selectPatient(patient)}
              >
                <div className="font-medium">{patient.name}</div>
                <div className="text-sm text-gray-600">📞 {patient.phone}</div>
                {patient.age && (
                  <div className="text-sm text-gray-600">Age: {patient.age}</div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Prescription Area */}
        <div className="prescription-area lg:col-span-2 bg-white rounded-lg shadow-md p-6">
          {selectedPatient ? (
            <>
              <div className="patient-header mb-6">
                <h2 className="text-xl font-semibold mb-2">
                  Patient: {selectedPatient.name}
                </h2>
                <div className="flex gap-4 mb-4">
                  <button
                    onClick={() => setShowNewPrescription(!showNewPrescription)}
                    className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 transition-colors"
                  >
                    {showNewPrescription ? 'Cancel' : 'New Prescription'}
                  </button>
                </div>
              </div>

              {showNewPrescription ? (
                <div className="new-prescription">
                  <h3 className="text-lg font-medium mb-4">Digital Prescription Pad</h3>
                  
                  {/* Drawing Canvas */}
                  <div className="canvas-section mb-6">
                    <h4 className="font-medium mb-2">Write Prescription (Draw Here)</h4>
                    <DrawingCanvas 
                      onDrawingChange={setDrawingData}
                      canvasData={drawingData}
                    />
                  </div>

                  {/* Additional Details */}
                  <div className="additional-details grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div>
                      <label className="block text-sm font-medium mb-2">Symptoms</label>
                      <textarea
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows="3"
                        placeholder="Patient symptoms..."
                        value={newPrescription.symptoms}
                        onChange={(e) => setNewPrescription({...newPrescription, symptoms: e.target.value})}
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-2">Diagnosis</label>
                      <textarea
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows="3"
                        placeholder="Diagnosis..."
                        value={newPrescription.diagnosis}
                        onChange={(e) => setNewPrescription({...newPrescription, diagnosis: e.target.value})}
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-2">Follow-up Date</label>
                      <input
                        type="date"
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                        value={newPrescription.follow_up_date}
                        onChange={(e) => setNewPrescription({...newPrescription, follow_up_date: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="actions">
                    <button
                      onClick={createPrescription}
                      className="px-6 py-3 bg-blue-500 text-white rounded font-medium hover:bg-blue-600 transition-colors"
                    >
                      Save Prescription
                    </button>
                  </div>
                </div>
              ) : (
                <div className="prescription-history">
                  <h3 className="text-lg font-medium mb-4">Prescription History</h3>
                  
                  <div className="prescriptions-list max-h-96 overflow-y-auto">
                    {prescriptions.map((prescription) => (
                      <div key={prescription.id} className="prescription-item border border-gray-200 rounded p-4 mb-4">
                        <div className="prescription-header mb-2">
                          <div className="text-sm text-gray-500">
                            {new Date(prescription.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        
                        {prescription.symptoms && (
                          <div className="mb-2">
                            <span className="font-medium">Symptoms: </span>
                            {prescription.symptoms}
                          </div>
                        )}
                        
                        {prescription.diagnosis && (
                          <div className="mb-2">
                            <span className="font-medium">Diagnosis: </span>
                            {prescription.diagnosis}
                          </div>
                        )}
                        
                        {prescription.medicines && prescription.medicines.length > 0 && (
                          <div className="medicines mb-2">
                            <span className="font-medium">AI Extracted Medicines:</span>
                            <ul className="list-disc list-inside ml-4 mt-1">
                              {prescription.medicines.map((med, idx) => (
                                <li key={idx} className="text-sm">
                                  <strong>{med.name}</strong> - {med.dosage}, {med.frequency}
                                  {med.duration && `, for ${med.duration}`}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        
                        {prescription.prescription_image && (
                          <div className="prescription-image mt-3">
                            <img
                              src={prescription.prescription_image}
                              alt="Prescription"
                              className="max-w-full h-auto border border-gray-300 rounded"
                              style={{ maxHeight: '200px' }}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="no-patient-selected text-center text-gray-500 py-12">
              <div className="text-lg mb-2">Select a patient to view/create prescriptions</div>
              <div className="text-sm">Use the search box to find patients by phone number</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Patient Dashboard Component
const PatientDashboard = () => {
  const [currentPatient, setCurrentPatient] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [patientPhone, setPatientPhone] = useState('');

  const loadPatientData = async () => {
    if (!patientPhone.trim()) return;
    
    try {
      // Search for patient by phone
      const patientsResponse = await axios.get(`${API}/patients/search/${patientPhone}`);
      if (patientsResponse.data.length > 0) {
        const patient = patientsResponse.data[0];
        setCurrentPatient(patient);
        
        // Load prescriptions
        const prescriptionsResponse = await axios.get(`${API}/prescriptions/patient/${patient.id}`);
        setPrescriptions(prescriptionsResponse.data);
        
        // Load reminders
        const remindersResponse = await axios.get(`${API}/reminders/patient/${patient.id}`);
        setReminders(remindersResponse.data);
      } else {
        alert('Patient not found with this phone number');
      }
    } catch (error) {
      console.error('Failed to load patient data:', error);
    }
  };

  return (
    <div className="patient-dashboard p-6 max-w-6xl mx-auto">
      <div className="header mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-4">
          📱 Patient Health Locker
        </h1>
        
        <div className="patient-login bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Access Your Health Records</h2>
          <div className="flex gap-4">
            <input
              type="text"
              placeholder="Enter your phone number"
              className="flex-1 px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
            />
            <button
              onClick={loadPatientData}
              className="px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
            >
              Access Records
            </button>
          </div>
        </div>
      </div>

      {currentPatient && (
        <div className="patient-content">
          <div className="patient-info bg-white rounded-lg shadow-md p-6 mb-6">
            <h2 className="text-xl font-semibold mb-2">Patient Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><strong>Name:</strong> {currentPatient.name}</div>
              <div><strong>Phone:</strong> {currentPatient.phone}</div>
              <div><strong>Age:</strong> {currentPatient.age || 'N/A'}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Prescriptions */}
            <div className="prescriptions bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">My Prescriptions</h2>
              
              <div className="prescriptions-list max-h-96 overflow-y-auto">
                {prescriptions.map((prescription) => (
                  <div key={prescription.id} className="prescription-card border border-gray-200 rounded p-4 mb-4">
                    <div className="prescription-date text-sm text-gray-500 mb-2">
                      📅 {new Date(prescription.created_at).toLocaleDateString()}
                    </div>
                    
                    {prescription.diagnosis && (
                      <div className="diagnosis mb-2">
                        <span className="font-medium text-blue-600">Diagnosis:</span>
                        <p className="text-sm">{prescription.diagnosis}</p>
                      </div>
                    )}
                    
                    {prescription.medicines && prescription.medicines.length > 0 && (
                      <div className="medicines mb-3">
                        <span className="font-medium text-green-600">Prescribed Medicines:</span>
                        <div className="medicine-list mt-2 space-y-2">
                          {prescription.medicines.map((med, idx) => (
                            <div key={idx} className="medicine-item bg-gray-50 p-3 rounded">
                              <div className="font-medium text-gray-800">{med.name}</div>
                              <div className="text-sm text-gray-600">
                                💊 {med.dosage} | ⏰ {med.frequency}
                                {med.duration && ` | 📅 ${med.duration}`}
                              </div>
                              {med.instructions && (
                                <div className="text-sm text-blue-600 mt-1">
                                  ℹ️ {med.instructions}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {prescription.prescription_image && (
                      <div className="prescription-image">
                        <img
                          src={prescription.prescription_image}
                          alt="Prescription"
                          className="w-full h-auto border border-gray-300 rounded mt-2"
                          style={{ maxHeight: '200px', objectFit: 'contain' }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Reminders */}
            <div className="reminders bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Medication Reminders</h2>
              
              <div className="reminders-list">
                {reminders.length > 0 ? (
                  reminders.map((reminder) => (
                    <div key={reminder.id} className="reminder-item bg-yellow-50 border border-yellow-200 rounded p-4 mb-3">
                      <div className="font-medium text-gray-800">{reminder.medicine_name}</div>
                      <div className="text-sm text-gray-600">
                        💊 {reminder.dosage} | ⏰ {reminder.frequency}
                      </div>
                      <div className="text-sm text-yellow-700 mt-1">
                        🔔 Next: {new Date(reminder.next_reminder).toLocaleString()}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="no-reminders text-center text-gray-500 py-8">
                    <div className="text-lg mb-2">No active reminders</div>
                    <div className="text-sm">Medication reminders will appear here</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Main App Component
const App = () => {
  const [currentView, setCurrentView] = useState('doctor');

  useEffect(() => {
    // Test backend connection
    const testConnection = async () => {
      try {
        const response = await axios.get(`${API}/`);
        console.log('Backend connected:', response.data.message);
      } catch (error) {
        console.error('Backend connection failed:', error);
      }
    };
    
    testConnection();
  }, []);

  return (
    <div className="App min-h-screen bg-gray-100">
      {/* Navigation */}
      <nav className="bg-white shadow-md p-4 mb-6">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="text-2xl font-bold text-blue-600">
            🩺 Arogya Sarthi
          </div>
          
          <div className="flex space-x-4">
            <button
              onClick={() => setCurrentView('doctor')}
              className={`px-4 py-2 rounded transition-colors ${
                currentView === 'doctor' 
                  ? 'bg-blue-500 text-white' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              👨‍⚕️ Doctor
            </button>
            <button
              onClick={() => setCurrentView('patient')}
              className={`px-4 py-2 rounded transition-colors ${
                currentView === 'patient' 
                  ? 'bg-blue-500 text-white' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              👩‍🦰 Patient
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main>
        {currentView === 'doctor' ? <DoctorDashboard /> : <PatientDashboard />}
      </main>
    </div>
  );
};

export default App;