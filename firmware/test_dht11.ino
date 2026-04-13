/*
 * DHT11 Test Sketch
 * Quick diagnostic to check if DHT11 is working
 */

#include <DHT.h>

#define DHTPIN 4
#define DHTTYPE DHT11

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  Serial.println("\n=== DHT11 Diagnostic Test ===");
  Serial.println("Starting DHT11 sensor...");

  dht.begin();
  delay(2000); // DHT11 needs time to stabilize

  Serial.println("DHT11 initialized. Starting readings...");
}

void loop() {
  Serial.println("\n--- Reading DHT11 ---");

  float temp = dht.readTemperature();
  float hum = dht.readHumidity();

  Serial.print("Temperature: ");
  if (isnan(temp)) {
    Serial.println("FAILED (NaN) ❌");
  } else {
    Serial.print(temp);
    Serial.println(" °C ✓");
  }

  Serial.print("Humidity: ");
  if (isnan(hum)) {
    Serial.println("FAILED (NaN) ❌");
  } else {
    Serial.print(hum);
    Serial.println(" % ✓");
  }

  if (isnan(temp) && isnan(hum)) {
    Serial.println("\n⚠️ SENSOR NOT RESPONDING");
    Serial.println("Check:");
    Serial.println("  1. VCC connected to 3.3V or 5V");
    Serial.println("  2. DATA connected to GPIO 4");
    Serial.println("  3. GND connected to GND");
    Serial.println("  4. Sensor is not damaged");
  }

  delay(3000); // Wait 3 seconds between readings
}
