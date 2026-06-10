import pandas as pd
import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MinMaxScaler
import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Dense, Dropout

print("Loading dataset...")
# 1. Load the data
df = pd.read_csv('fraudguard_dataset.csv')

# 2. Map categorical labels to integers for the neural network
label_mapping = {'Low': 0, 'Medium': 1, 'High': 2}
df['risk_label'] = df['risk_label'].map(label_mapping)

# 3. Separate features (X) and target (y)
X = df.drop('risk_label', axis=1)
y = df['risk_label']

# 4. Split into training and testing sets (80/20 split)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

print("Scaling features...")
# 5. Normalize the features to a [0, 1] range
scaler = MinMaxScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

# Save the scaler so the live API can use it later
joblib.dump(scaler, 'scaler.pkl')

print("Building the Artificial Neural Network...")
# 6. Define the Keras Sequential Model
model = Sequential([
    Dense(64, activation='relu', input_shape=(X_train.shape[1],)),
    Dropout(0.3),
    Dense(32, activation='relu'),
    Dropout(0.2),
    Dense(16, activation='relu'),
    Dense(3, activation='softmax') # 3 output neurons for Low, Medium, High
])

# 7. Compile the model
model.compile(
    optimizer='adam',
    loss='sparse_categorical_crossentropy',
    metrics=['accuracy']
)

print("Training the model...")
# 8. Train the model
history = model.fit(
    X_train_scaled, 
    y_train, 
    epochs=50, 
    batch_size=32, 
    validation_split=0.1,
    verbose=1
)

print("Evaluating the model on test data...")
# 9. Evaluate accuracy
test_loss, test_acc = model.evaluate(X_test_scaled, y_test, verbose=0)
print(f"Test Accuracy: {test_acc:.4f}")

print("Saving the model...")
# 10. Save the trained model to disk
model.save('fraudguard_model.h5')
print("Training complete! 'fraudguard_model.h5' and 'scaler.pkl' are ready.")
