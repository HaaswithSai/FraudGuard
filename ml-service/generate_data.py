import pandas as pd
import random
import numpy as np

# Number of samples to generate
NUM_SAMPLES = 10000

data = []

for _ in range(NUM_SAMPLES):
    # Randomly decide which class to generate so our dataset is balanced
    risk_class = random.choice(['Low', 'Medium', 'High'])
    
    if risk_class == 'Low':
        # Normal user: Sitting at home or moving slowly, same laptop
        geo_velocity = random.uniform(0.0, 60.0) 
        device_similarity = random.uniform(0.85, 1.0)
        time_since_last = random.uniform(1.0, 72.0)
        login_anomaly = random.uniform(0.0, 1.5)
        ip_reputation = random.randint(0, 10)
        known_device = 1
        region_change = 0

    elif risk_class == 'Medium':
        # Slight anomalies: Real travel OR new device, but not both
        scenario = random.choice(['travel', 'new_device'])
        if scenario == 'travel':
            geo_velocity = random.uniform(60.0, 900.0)
            device_similarity = random.uniform(0.8, 1.0)
            region_change = 1
            known_device = 1
        else:
            geo_velocity = random.uniform(0.0, 50.0)
            device_similarity = random.uniform(0.2, 0.6)
            region_change = 0
            known_device = 0
            
        time_since_last = random.uniform(0.5, 24.0)
        login_anomaly = random.uniform(1.0, 4.0)
        ip_reputation = random.randint(10, 40)

    else: # High Risk
        # Hackers: Impossible travel, spoofed/new devices, bad IPs, spamming logins
        geo_velocity = random.uniform(5000.0, 30000.0)
        device_similarity = random.uniform(0.0, 0.3)
        time_since_last = random.uniform(0.01, 1.0)
        login_anomaly = random.uniform(5.0, 15.0)
        ip_reputation = random.randint(60, 100)
        known_device = 0
        region_change = 1

    # Append the row
    data.append([
        geo_velocity, 
        device_similarity, 
        time_since_last, 
        login_anomaly, 
        ip_reputation, 
        known_device, 
        region_change, 
        risk_class
    ])

# Create a DataFrame and save to CSV
columns = [
    'geo_velocity', 'device_similarity', 'time_since_last_login', 
    'login_frequency_anomaly', 'ip_reputation_score', 
    'known_device', 'region_change', 'risk_label'
]

df = pd.DataFrame(data, columns=columns)

# Shuffle the dataset to ensure a random distribution
df = df.sample(frac=1).reset_index(drop=True)

# Save to CSV
df.to_csv('fraudguard_dataset.csv', index=False)
print("Successfully generated 'fraudguard_dataset.csv' with 10,000 samples!")
