import os
import numpy as np
import joblib
from flask import Flask, request, jsonify
from flask_cors import CORS
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'  # Suppress TensorFlow logging spam
from tensorflow.keras.models import load_model

app = Flask(__name__)
CORS(app)  # Allow cross-origin requests

print("Loading Scaler and ANN Model...")
try:
    scaler = joblib.load('scaler.pkl')
    model = load_model('fraudguard_model.h5')
    print("Successfully loaded ML assets.")
except Exception as e:
    print(f"Error loading assets: {e}")
    print("Make sure 'train_model.py' has been run first!")

# Risk label mapping (reverse of what we used in training)
RISK_LABELS = {0: 'Low', 1: 'Medium', 2: 'High'}

@app.route('/predict', methods=['POST'])
def predict_risk():
    try:
        data = request.get_json()
        
        # 1. Extract the 7 features in the EXACT order the model was trained on
        features = [
            float(data.get('geo_velocity', 0.0)),
            float(data.get('device_similarity', 1.0)),
            float(data.get('time_since_last_login', 24.0)),
            float(data.get('login_frequency_anomaly', 0.0)),
            float(data.get('ip_reputation_score', 0.0)),
            int(data.get('known_device', 1)),
            int(data.get('region_change', 0))
        ]
        
        # 2. Convert to NumPy array and reshape for a single prediction
        feature_array = np.array(features).reshape(1, -1)
        
        # 3. Scale the features using the loaded MinMaxScaler
        scaled_features = scaler.transform(feature_array)
        
        # 4. Run the prediction through the Neural Network
        predictions = model.predict(scaled_features, verbose=0)
        
        # 5. Decode the Softmax output
        predicted_class_index = np.argmax(predictions[0])
        risk_label = RISK_LABELS[predicted_class_index]
        
        # Calculate a unified risk score (0.0 to 1.0)
        risk_score = float(predictions[0][2]) + (float(predictions[0][1]) * 0.5) 
        
        # Cap score at 0.99 for display aesthetics
        risk_score = min(risk_score, 0.99)
        
        # We return both riskLabel and riskLevel to ensure compatibility with Node.js
        return jsonify({
            "riskScore": round(risk_score, 3),
            "riskLabel": risk_label,
            "riskLevel": risk_label
        }), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    # Run on port 5005 to avoid collision with Node.js on 5000
    app.run(host='0.0.0.0', port=5005, debug=True)
