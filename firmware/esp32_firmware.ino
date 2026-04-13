#include <WiFi.h>
#include <WebSocketsServer.h>
#include <DHT.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>

// --- Network Credentials ---
const char* ssid = "Enjody House";         
const char* password = "19701970"; 

// --- Pin Definitions ---
#define DHTPIN 4
#define DHTTYPE DHT11
#define LDR_PIN 34
#define SERVO_PIN 18
#define DOORBELL_BTN 33  // Physical doorbell button (pull-up, press = LOW)

// --- 8x LED Pins ---
#define WARM_LED_1 5
#define WARM_LED_2 23
#define WARM_LED_3 25
#define WARM_LED_4 26

#define WHITE_LED_1 15
#define WHITE_LED_2 19
#define WHITE_LED_3 27
#define WHITE_LED_4 32

DHT dht(DHTPIN, DHTTYPE);
Servo windowServo;      
WebSocketsServer webSocket = WebSocketsServer(81);

unsigned long lastSendTime = 0;
const int sendInterval = 2000;

// Doorbell button state
bool lastButtonState = HIGH;
unsigned long lastDebounceTime = 0;
const unsigned long debounceDelay = 50;

// Simulated sensor state (smooth drift instead of random jumps)
float simAirQuality = 25.0;    // PPM baseline for clean indoor air
float simPowerDraw  = 2500.0;  // mW baseline (ESP32 idle)

// Helper function to set all 8 LEDs at once
void setAllRoomLights(int state) {
  // Warm Lights
  digitalWrite(WARM_LED_1, state);
  digitalWrite(WARM_LED_2, state);
  digitalWrite(WARM_LED_3, state);
  digitalWrite(WARM_LED_4, state);
  
  // White Lights
  digitalWrite(WHITE_LED_1, state);
  digitalWrite(WHITE_LED_2, state);
  digitalWrite(WHITE_LED_3, state);
  digitalWrite(WHITE_LED_4, state);
}

// --- INCOMING MESSAGE HANDLER ---
void webSocketEvent(uint8_t num, WStype_t type, uint8_t * payload, size_t length) {
  if (type == WStype_TEXT) {
    // Capacity increased to 512 to handle LED arrays safely
    StaticJsonDocument<512> doc;
    DeserializationError error = deserializeJson(doc, payload);

    if (!error) {
      // 1. Unified Setup for 8 Individual LEDs via Arrays
      if (doc.containsKey("warmLeds") || doc.containsKey("whiteLeds")) {
        
        // Handle Warm LEDs
        if (doc.containsKey("warmLeds")) {
          JsonArray warm = doc["warmLeds"].as<JsonArray>();
          digitalWrite(WARM_LED_1, warm[0].as<int>());
          digitalWrite(WARM_LED_2, warm[1].as<int>());
          digitalWrite(WARM_LED_3, warm[2].as<int>());
          digitalWrite(WARM_LED_4, warm[3].as<int>());
        }
        
        // Handle White LEDs
        if (doc.containsKey("whiteLeds")) {
          JsonArray white = doc["whiteLeds"].as<JsonArray>();
          digitalWrite(WHITE_LED_1, white[0].as<int>());
          digitalWrite(WHITE_LED_2, white[1].as<int>());
          digitalWrite(WHITE_LED_3, white[2].as<int>());
          digitalWrite(WHITE_LED_4, white[3].as<int>());
        }
        
        Serial.println("Web Command -> Individual LEDs Updated from Matrix Dashboard");
      }

      // Legacy fallback (Optionally keep if migrating)
      else if (doc.containsKey("led")) {
        int ledState = doc["led"]; 
        setAllRoomLights(ledState); 
        Serial.print("Web Command -> All Room Lights set to: ");
        Serial.println(ledState);
      }

      // 2. Servo Command
      if (doc.containsKey("servo")) {
        int angle = doc["servo"];
        windowServo.write(angle);
        Serial.print("Web Command -> Servo moved to: ");
        Serial.println(angle);
      }

      // 3. Doorbell / Intruder relay - broadcast to all connected clients
      if (doc.containsKey("doorbell") || doc.containsKey("intruder")) {
        String relayPayload;
        serializeJson(doc, relayPayload);
        webSocket.broadcastTXT(relayPayload);
        Serial.println("Relay -> Security alert broadcast to all clients");
      }
    }
  }
}

void setup() {
  Serial.begin(115200);
  dht.begin();
  
  pinMode(LDR_PIN, INPUT);
  pinMode(DOORBELL_BTN, INPUT_PULLUP);  // Doorbell button with internal pull-up

  // Setup all 8 LED pins as outputs
  pinMode(WARM_LED_1, OUTPUT);
  pinMode(WARM_LED_2, OUTPUT);
  pinMode(WARM_LED_3, OUTPUT);
  pinMode(WARM_LED_4, OUTPUT);
  
  pinMode(WHITE_LED_1, OUTPUT);
  pinMode(WHITE_LED_2, OUTPUT);
  pinMode(WHITE_LED_3, OUTPUT);
  pinMode(WHITE_LED_4, OUTPUT);
  
  // Start with all LEDs OFF
  setAllRoomLights(0); 

  // Setup the Servo
  windowServo.attach(SERVO_PIN);
  windowServo.write(0); // Start window closed

  // Connect to Wi-Fi
  Serial.print("Connecting to Wi-Fi");
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  
  Serial.println("\n--- WiFi Connected ---");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());

  // Start the Server
  webSocket.begin();
  webSocket.onEvent(webSocketEvent); 
}

void loop() {
  webSocket.loop(); // Listen for commands

  // Check doorbell button (with debouncing)
  bool currentButtonState = digitalRead(DOORBELL_BTN);
  unsigned long currentTime = millis();

  if (currentButtonState != lastButtonState) {
    lastDebounceTime = currentTime;
  }

  if ((currentTime - lastDebounceTime) > debounceDelay) {
    // Button state has been stable for debounce delay
    if (currentButtonState == LOW && lastButtonState == HIGH) {
      // Button pressed (HIGH to LOW transition)
      Serial.println("🔔 Doorbell pressed!");

      // Send doorbell alert to all connected clients
      StaticJsonDocument<100> doorbellDoc;
      doorbellDoc["doorbell"] = true;
      String doorbellPayload;
      serializeJson(doorbellDoc, doorbellPayload);
      webSocket.broadcastTXT(doorbellPayload);
    }
  }

  lastButtonState = currentButtonState;
  if (currentTime - lastSendTime >= sendInterval) {
    lastSendTime = currentTime; 

    // Read Real Sensors
    float temp = dht.readTemperature();
    float hum = dht.readHumidity();
    int lightState = !digitalRead(LDR_PIN); // Active-Low applied!

    // --- Simulated Air Quality (MQ-135 style) ---
    // Small random walk: drift ±0.5 PPM per tick, stay within 15-55 PPM
    simAirQuality += (random(-10, 11) / 20.0);  // ±0.5 step
    simAirQuality = constrain(simAirQuality, 15.0, 55.0);
    // Gentle pull toward baseline (25 PPM clean air) to avoid long drifts
    simAirQuality += (25.0 - simAirQuality) * 0.02;

    // --- Simulated Power Draw based on actual component states ---
    float basePower = 2500.0;  // ESP32 + DHT11 + LDR idle draw ~2.5W
    float ledPower  = 0;
    // Count how many LEDs are currently on
    int ledPins[] = {WARM_LED_1, WARM_LED_2, WARM_LED_3, WARM_LED_4,
                     WHITE_LED_1, WHITE_LED_2, WHITE_LED_3, WHITE_LED_4};
    for (int i = 0; i < 8; i++) {
      if (digitalRead(ledPins[i]) == HIGH) ledPower += 100.0; // ~100mW per LED
    }
    float servoPower = (windowServo.read() > 5) ? 500.0 : 100.0; // active vs idle
    simPowerDraw = basePower + ledPower + servoPower;
    // Add tiny sensor noise (±20 mW)
    simPowerDraw += (random(-20, 21));

    StaticJsonDocument<200> doc;
    doc["temperature"] = isnan(temp) ? 0 : temp;
    doc["humidity"] = isnan(hum) ? 0 : hum;
    doc["lightState"] = lightState;
    doc["airQuality"] = (int)round(simAirQuality);
    doc["powerDrawRaw"] = (int)round(simPowerDraw);

    String payload;
    serializeJson(doc, payload);
    
    Serial.println(payload);
    webSocket.broadcastTXT(payload); 
  }
}
