import React, { useState, useEffect, useRef } from "react";
import "./App.css";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Advanced Canvas Drawing Component with Mobile Optimization
const AdvancedDrawingCanvas = ({ onDrawingChange, canvasData }) => {
  const canvasRef = useRef(null);
  const contextRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lastPoint, setLastPoint] = useState(null);
  const [strokeHistory, setStrokeHistory] = useState([]);
  const [currentStroke, setCurrentStroke] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [penSettings, setPenSettings] = useState({
    color: '#2563eb',
    thickness: 2,
    smoothing: 0.3,
    thinning: 0.6
  });

  // Drawing smoothing algorithm using quadratic curves
  const smoothLine = (points) => {
    if (points.length < 3) return points;
    
    const smoothedPoints = [];
    smoothedPoints.push(points[0]);
    
    for (let i = 1; i < points.length - 1; i++) {
      const prevPoint = points[i - 1];
      const currentPoint = points[i];
      const nextPoint = points[i + 1];
      
      // Apply smoothing using weighted average
      const smoothX = prevPoint.x * 0.2 + currentPoint.x * 0.6 + nextPoint.x * 0.2;
      const smoothY = prevPoint.y * 0.2 + currentPoint.y * 0.6 + nextPoint.y * 0.2;
      
      smoothedPoints.push({ x: smoothX, y: smoothY, pressure: currentPoint.pressure || 1 });
    }
    
    smoothedPoints.push(points[points.length - 1]);
    return smoothedPoints;
  };

  // Dynamic stroke width based on speed and pressure
  const calculateStrokeWidth = (point1, point2, baseWidth) => {
    if (!point1 || !point2) return baseWidth;
    
    const distance = Math.sqrt(
      Math.pow(point2.x - point1.x, 2) + Math.pow(point2.y - point1.y, 2)
    );
    
    // Thinner lines for faster movements, thicker for slower
    const speedFactor = Math.max(0.3, Math.min(2.0, 10 / (distance + 1)));
    const pressure = point2.pressure || 1;
    
    return baseWidth * speedFactor * pressure;
  };

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    
    // Set up high-DPI canvas
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    context.scale(dpr, dpr);
    
    // Configure context for smooth drawing
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.imageSmoothingEnabled = true;
    context.strokeStyle = penSettings.color;
    context.lineWidth = penSettings.thickness;
    
    contextRef.current = context;
    
    // Load existing drawing if provided
    if (canvasData) {
      const img = new Image();
      img.onload = () => {
        context.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = canvasData;
    }
  }, [canvasData, penSettings]);

  // Get point coordinates (works for both mouse and touch)
  const getPointFromEvent = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    
    let clientX, clientY, pressure = 1;
    
    if (e.touches && e.touches[0]) {
      // Touch event
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
      // Simulate pressure based on touch force if available
      pressure = e.touches[0].force || Math.random() * 0.3 + 0.7;
    } else {
      // Mouse event
      clientX = e.clientX;
      clientY = e.clientY;
      // Simulate slight pressure variation for mouse
      pressure = Math.random() * 0.2 + 0.9;
    }
    
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
      pressure: pressure,
      timestamp: Date.now()
    };
  };

  // Start drawing
  const startDrawing = (e) => {
    e.preventDefault();
    setIsDrawing(true);
    
    const point = getPointFromEvent(e);
    setLastPoint(point);
    setCurrentStroke([point]);
    
    const context = contextRef.current;
    context.beginPath();
    context.moveTo(point.x, point.y);
  };

  // Continue drawing with advanced smoothing
  const draw = (e) => {
    e.preventDefault();
    if (!isDrawing || !contextRef.current) return;
    
    const point = getPointFromEvent(e);
    const context = contextRef.current;
    
    if (lastPoint) {
      // Calculate dynamic stroke width
      const strokeWidth = calculateStrokeWidth(lastPoint, point, penSettings.thickness);
      context.lineWidth = strokeWidth;
      
      // Use quadratic curve for smoother lines
      const midPoint = {
        x: (lastPoint.x + point.x) / 2,
        y: (lastPoint.y + point.y) / 2,
        pressure: (lastPoint.pressure + point.pressure) / 2
      };
      
      context.quadraticCurveTo(lastPoint.x, lastPoint.y, midPoint.x, midPoint.y);
      context.stroke();
      
      // Update stroke data
      const newStroke = [...currentStroke, point];
      setCurrentStroke(newStroke);
    }
    
    setLastPoint(point);
  };

  // Stop drawing and apply final smoothing
  const stopDrawing = (e) => {
    e.preventDefault();
    if (!isDrawing) return;
    
    setIsDrawing(false);
    
    const context = contextRef.current;
    context.closePath();
    
    // Apply final smoothing to the entire stroke
    if (currentStroke.length > 2) {
      const smoothedStroke = smoothLine(currentStroke);
      
      // Redraw the stroke with smoothing
      context.beginPath();
      context.moveTo(smoothedStroke[0].x, smoothedStroke[0].y);
      
      for (let i = 1; i < smoothedStroke.length - 1; i++) {
        const point = smoothedStroke[i];
        const nextPoint = smoothedStroke[i + 1];
        const midPoint = {
          x: (point.x + nextPoint.x) / 2,
          y: (point.y + nextPoint.y) / 2
        };
        
        const strokeWidth = calculateStrokeWidth(point, nextPoint, penSettings.thickness);
        context.lineWidth = strokeWidth;
        context.quadraticCurveTo(point.x, point.y, midPoint.x, midPoint.y);
      }
      
      context.stroke();
      
      // Save stroke to history
      setStrokeHistory(prev => [...prev, smoothedStroke]);
    }
    
    setCurrentStroke([]);
    setLastPoint(null);
    
    // Convert canvas to base64 and notify parent
    if (onDrawingChange) {
      const imageData = canvasRef.current.toDataURL('image/png', 0.9);
      onDrawingChange(imageData);
    }
  };

  // Clear canvas
  const clearCanvas = () => {
    const context = contextRef.current;
    const canvas = canvasRef.current;
    
    if (context && canvas) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      setStrokeHistory([]);
      setCurrentStroke([]);
      
      if (onDrawingChange) {
        onDrawingChange(null);
      }
    }
  };

  // Undo last stroke
  const undoStroke = () => {
    if (strokeHistory.length === 0) return;
    
    const context = contextRef.current;
    const canvas = canvasRef.current;
    
    // Remove last stroke from history
    const newHistory = strokeHistory.slice(0, -1);
    setStrokeHistory(newHistory);
    
    // Clear and redraw all remaining strokes
    context.clearRect(0, 0, canvas.width, canvas.height);
    
    newHistory.forEach(stroke => {
      if (stroke.length > 1) {
        context.beginPath();
        context.moveTo(stroke[0].x, stroke[0].y);
        
        for (let i = 1; i < stroke.length; i++) {
          const point = stroke[i];
          const prevPoint = stroke[i - 1];
          const strokeWidth = calculateStrokeWidth(prevPoint, point, penSettings.thickness);
          context.lineWidth = strokeWidth;
          context.lineTo(point.x, point.y);
        }
        
        context.stroke();
      }
    });
    
    // Update parent
    if (onDrawingChange) {
      const imageData = newHistory.length > 0 ? canvas.toDataURL('image/png', 0.9) : null;
      onDrawingChange(imageData);
    }
  };

  return (
    <div className="advanced-drawing-container">
      {/* Mobile-Optimized Toolbar */}
      <div className="drawing-toolbar">
        <div className="toolbar-row">
          <div className="pen-controls">
            <label className="control-label">Thickness:</label>
            <input
              type="range"
              min="1"
              max="10"
              value={penSettings.thickness}
              onChange={(e) => setPenSettings(prev => ({...prev, thickness: parseInt(e.target.value)}))}
              className="thickness-slider"
            />
            <span className="thickness-value">{penSettings.thickness}px</span>
          </div>
          
          <div className="pen-colors">
            {['#2563eb', '#dc2626', '#16a34a', '#ca8a04', '#7c3aed'].map(color => (
              <button
                key={color}
                className={`color-btn ${penSettings.color === color ? 'active' : ''}`}
                style={{ backgroundColor: color }}
                onClick={() => setPenSettings(prev => ({...prev, color}))}
              />
            ))}
          </div>
        </div>
        
        <div className="toolbar-row">
          <div className="action-buttons">
            <button onClick={undoStroke} className="action-btn undo-btn" disabled={strokeHistory.length === 0}>
              ↶ Undo
            </button>
            <button onClick={clearCanvas} className="action-btn clear-btn">
              🗑️ Clear
            </button>
          </div>
        </div>
      </div>

      {/* Advanced Canvas */}
      <div className="canvas-container">
        <canvas
          ref={canvasRef}
          className="drawing-canvas"
          // Mouse events
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          // Touch events for mobile
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
        
        <div className="canvas-overlay">
          <div className="prescription-hint">
            📝 Write prescription here - optimized for finger drawing
          </div>
        </div>
      </div>
    </div>
  );
};

// Mobile-Optimized Doctor Dashboard
const DoctorDashboard = () => {
  const [currentDoctor, setCurrentDoctor] = useState(null);
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [showNewPrescription, setShowNewPrescription] = useState(false);
  const [drawingData, setDrawingData] = useState(null);
  const [searchPhone, setSearchPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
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
        setCurrentDoctor(response.data[0]);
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
    
    setIsLoading(true);
    try {
      const response = await axios.get(`${API}/patients/search/${searchPhone}`);
      setPatients(response.data);
    } catch (error) {
      console.error('Failed to search patients:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPatientPrescriptions = async (patientId) => {
    setIsLoading(true);
    try {
      const response = await axios.get(`${API}/prescriptions/patient/${patientId}`);
      setPrescriptions(response.data);
    } catch (error) {
      console.error('Failed to load prescriptions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const selectPatient = (patient) => {
    setSelectedPatient(patient);
    setShowNewPrescription(false);
    loadPatientPrescriptions(patient.id);
  };

  const createPrescription = async () => {
    if (!selectedPatient || !currentDoctor) {
      alert('Please select a patient first');
      return;
    }

    setIsLoading(true);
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
      
      alert('✅ Prescription created successfully with AI analysis!');
      setShowNewPrescription(false);
      setDrawingData(null);
      setNewPrescription({ symptoms: '', diagnosis: '', follow_up_date: '' });
      
      loadPatientPrescriptions(selectedPatient.id);
      
    } catch (error) {
      console.error('Failed to create prescription:', error);
      alert('❌ Failed to create prescription. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mobile-doctor-dashboard">
      {/* Mobile Header */}
      <div className="mobile-header">
        <div className="header-content">
          <h1 className="dashboard-title">🩺 Doctor Dashboard</h1>
          {currentDoctor && (
            <p className="doctor-welcome">Dr. {currentDoctor.name}</p>
          )}
        </div>
      </div>

      {/* Mobile Layout */}
      <div className="mobile-layout">
        
        {/* Patient Search Section */}
        <div className="search-section">
          <h2 className="section-title">👥 Patient Search</h2>
          
          <div className="search-bar">
            <input
              type="tel"
              placeholder="Search by phone number"
              className="mobile-search-input"
              value={searchPhone}
              onChange={(e) => setSearchPhone(e.target.value)}
            />
            <button
              onClick={searchPatients}
              className="mobile-search-btn"
              disabled={isLoading}
            >
              {isLoading ? '⏳' : '🔍'}
            </button>
          </div>

          {/* Patient List - Mobile Optimized */}
          <div className="mobile-patient-list">
            {patients.map((patient) => (
              <div
                key={patient.id}
                className={`mobile-patient-card ${selectedPatient?.id === patient.id ? 'selected' : ''}`}
                onClick={() => selectPatient(patient)}
              >
                <div className="patient-info">
                  <div className="patient-name">{patient.name}</div>
                  <div className="patient-details">
                    📞 {patient.phone}
                    {patient.age && ` • Age: ${patient.age}`}
                  </div>
                </div>
                <div className="select-indicator">
                  {selectedPatient?.id === patient.id ? '✓' : '▶'}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Prescription Section */}
        {selectedPatient && (
          <div className="prescription-section">
            <div className="patient-header">
              <h2 className="section-title">📋 {selectedPatient.name}</h2>
              <button
                onClick={() => setShowNewPrescription(!showNewPrescription)}
                className={`mobile-action-btn ${showNewPrescription ? 'cancel' : 'primary'}`}
              >
                {showNewPrescription ? '❌ Cancel' : '➕ New Prescription'}
              </button>
            </div>

            {showNewPrescription ? (
              <div className="mobile-prescription-form">
                <h3 className="form-title">✍️ Digital Prescription Pad</h3>
                
                {/* Advanced Drawing Canvas */}
                <div className="canvas-section">
                  <AdvancedDrawingCanvas 
                    onDrawingChange={setDrawingData}
                    canvasData={drawingData}
                  />
                </div>

                {/* Form Fields - Mobile Layout */}
                <div className="form-fields">
                  <div className="field-group">
                    <label className="field-label">🤒 Symptoms</label>
                    <textarea
                      className="mobile-textarea"
                      rows="3"
                      placeholder="Patient symptoms..."
                      value={newPrescription.symptoms}
                      onChange={(e) => setNewPrescription({...newPrescription, symptoms: e.target.value})}
                    />
                  </div>
                  
                  <div className="field-group">
                    <label className="field-label">🏥 Diagnosis</label>
                    <textarea
                      className="mobile-textarea"
                      rows="3"
                      placeholder="Diagnosis..."
                      value={newPrescription.diagnosis}
                      onChange={(e) => setNewPrescription({...newPrescription, diagnosis: e.target.value})}
                    />
                  </div>
                  
                  <div className="field-group">
                    <label className="field-label">📅 Follow-up Date</label>
                    <input
                      type="date"
                      className="mobile-date-input"
                      value={newPrescription.follow_up_date}
                      onChange={(e) => setNewPrescription({...newPrescription, follow_up_date: e.target.value})}
                    />
                  </div>
                </div>

                <button
                  onClick={createPrescription}
                  className="save-prescription-btn"
                  disabled={isLoading}
                >
                  {isLoading ? '⏳ Processing with AI...' : '💾 Save Prescription'}
                </button>
              </div>
            ) : (
              <div className="prescription-history">
                <h3 className="form-title">📖 Prescription History</h3>
                
                {isLoading ? (
                  <div className="loading-state">⏳ Loading prescriptions...</div>
                ) : (
                  <div className="mobile-prescription-list">
                    {prescriptions.map((prescription) => (
                      <div key={prescription.id} className="mobile-prescription-card">
                        <div className="prescription-header">
                          <span className="prescription-date">
                            📅 {new Date(prescription.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        
                        {prescription.symptoms && (
                          <div className="prescription-item">
                            <strong>🤒 Symptoms:</strong>
                            <p>{prescription.symptoms}</p>
                          </div>
                        )}
                        
                        {prescription.diagnosis && (
                          <div className="prescription-item">
                            <strong>🏥 Diagnosis:</strong>
                            <p>{prescription.diagnosis}</p>
                          </div>
                        )}
                        
                        {prescription.medicines && prescription.medicines.length > 0 && (
                          <div className="prescription-item">
                            <strong>💊 AI Extracted Medicines:</strong>
                            <div className="medicine-grid">
                              {prescription.medicines.map((med, idx) => (
                                <div key={idx} className="medicine-card">
                                  <div className="medicine-name">{med.name}</div>
                                  <div className="medicine-details">
                                    💊 {med.dosage} • ⏰ {med.frequency}
                                    {med.duration && ` • 📅 ${med.duration}`}
                                  </div>
                                  {med.instructions && (
                                    <div className="medicine-instructions">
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
                            <strong>✍️ Digital Prescription:</strong>
                            <img
                              src={prescription.prescription_image}
                              alt="Prescription"
                              className="mobile-prescription-img"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {!selectedPatient && (
          <div className="no-patient-state">
            <div className="empty-state-icon">👆</div>
            <h3>Select a Patient</h3>
            <p>Choose a patient from the search results above to view or create prescriptions</p>
          </div>
        )}
      </div>
    </div>
  );
};

// Mobile-Optimized Patient Dashboard
const PatientDashboard = () => {
  const [currentPatient, setCurrentPatient] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [patientPhone, setPatientPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const loadPatientData = async () => {
    if (!patientPhone.trim()) {
      alert('Please enter your phone number');
      return;
    }
    
    setIsLoading(true);
    try {
      const patientsResponse = await axios.get(`${API}/patients/search/${patientPhone}`);
      if (patientsResponse.data.length > 0) {
        const patient = patientsResponse.data[0];
        setCurrentPatient(patient);
        
        const prescriptionsResponse = await axios.get(`${API}/prescriptions/patient/${patient.id}`);
        setPrescriptions(prescriptionsResponse.data);
        
        const remindersResponse = await axios.get(`${API}/reminders/patient/${patient.id}`);
        setReminders(remindersResponse.data);
      } else {
        alert('❌ Patient not found with this phone number');
      }
    } catch (error) {
      console.error('Failed to load patient data:', error);
      alert('❌ Failed to load patient data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mobile-patient-dashboard">
      {/* Mobile Header */}
      <div className="mobile-header">
        <div className="header-content">
          <h1 className="dashboard-title">📱 Health Locker</h1>
          <p className="dashboard-subtitle">Your Digital Health Records</p>
        </div>
      </div>
      
      {/* Login Section */}
      <div className="patient-login-section">
        <div className="login-card">
          <h2 className="login-title">🔐 Access Your Records</h2>
          <div className="login-form">
            <input
              type="tel"
              placeholder="Enter your phone number"
              className="mobile-phone-input"
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
            />
            <button
              onClick={loadPatientData}
              className="mobile-login-btn"
              disabled={isLoading}
            >
              {isLoading ? '⏳ Accessing...' : '🔓 Access Records'}
            </button>
          </div>
        </div>
      </div>

      {/* Patient Content */}
      {currentPatient && (
        <div className="patient-content">
          {/* Patient Info */}
          <div className="patient-info-card">
            <h2 className="card-title">👤 Patient Information</h2>
            <div className="info-grid">
              <div className="info-item">
                <span className="info-label">Name:</span>
                <span className="info-value">{currentPatient.name}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Phone:</span>
                <span className="info-value">{currentPatient.phone}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Age:</span>
                <span className="info-value">{currentPatient.age || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Prescriptions */}
          <div className="prescriptions-card">
            <h2 className="card-title">💊 My Prescriptions</h2>
            
            <div className="mobile-prescriptions-list">
              {prescriptions.map((prescription) => (
                <div key={prescription.id} className="mobile-prescription-item">
                  <div className="prescription-date-header">
                    📅 {new Date(prescription.created_at).toLocaleDateString()}
                  </div>
                  
                  {prescription.diagnosis && (
                    <div className="prescription-detail">
                      <div className="detail-label">🏥 Diagnosis:</div>
                      <div className="detail-value">{prescription.diagnosis}</div>
                    </div>
                  )}
                  
                  {prescription.medicines && prescription.medicines.length > 0 && (
                    <div className="prescription-detail">
                      <div className="detail-label">💊 Medicines:</div>
                      <div className="medicines-mobile-list">
                        {prescription.medicines.map((med, idx) => (
                          <div key={idx} className="mobile-medicine-card">
                            <div className="medicine-name-mobile">{med.name}</div>
                            <div className="medicine-details-mobile">
                              💊 {med.dosage} • ⏰ {med.frequency}
                              {med.duration && ` • 📅 ${med.duration}`}
                            </div>
                            {med.instructions && (
                              <div className="medicine-instructions-mobile">
                                ℹ️ {med.instructions}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {prescription.prescription_image && (
                    <div className="prescription-detail">
                      <div className="detail-label">✍️ Prescription:</div>
                      <img
                        src={prescription.prescription_image}
                        alt="Prescription"
                        className="mobile-prescription-image"
                      />
                    </div>
                  )}
                </div>
              ))}
              
              {prescriptions.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon">📋</div>
                  <p>No prescriptions found</p>
                </div>
              )}
            </div>
          </div>

          {/* Reminders */}
          <div className="reminders-card">
            <h2 className="card-title">🔔 Medication Reminders</h2>
            
            <div className="mobile-reminders-list">
              {reminders.length > 0 ? (
                reminders.map((reminder) => (
                  <div key={reminder.id} className="mobile-reminder-item">
                    <div className="reminder-medicine">{reminder.medicine_name}</div>
                    <div className="reminder-details">
                      💊 {reminder.dosage} • ⏰ {reminder.frequency}
                    </div>
                    <div className="reminder-next">
                      🔔 Next: {new Date(reminder.next_reminder).toLocaleString()}
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">🔔</div>
                  <p>No active medication reminders</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Main App Component with Mobile Navigation
const App = () => {
  const [currentView, setCurrentView] = useState('doctor');
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    // Detect mobile device
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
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
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return (
    <div className={`App ${isMobile ? 'mobile' : 'desktop'}`}>
      {/* Mobile-Optimized Navigation */}
      <nav className="mobile-navigation">
        <div className="nav-content">
          <div className="app-logo">
            🩺 Arogya Sarthi
          </div>
          
          <div className="nav-buttons">
            <button
              onClick={() => setCurrentView('doctor')}
              className={`nav-btn ${currentView === 'doctor' ? 'active' : ''}`}
            >
              <span className="nav-icon">👨‍⚕️</span>
              <span className="nav-label">Doctor</span>
            </button>
            <button
              onClick={() => setCurrentView('patient')}
              className={`nav-btn ${currentView === 'patient' ? 'active' : ''}`}
            >
              <span className="nav-icon">👩‍🦰</span>
              <span className="nav-label">Patient</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="main-content">
        {currentView === 'doctor' ? <DoctorDashboard /> : <PatientDashboard />}
      </main>
    </div>
  );
};

export default App;