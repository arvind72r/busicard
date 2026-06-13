package com.busicard;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothGattServerCallback;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.content.Context;
import android.os.ParcelUuid;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

public class BlePeripheralModule extends ReactContextBaseJavaModule {
    private BluetoothLeAdvertiser advertiser;
    private BluetoothGattServer gattServer;
    private AdvertiseCallback advertiseCallback;
    private final ReactApplicationContext reactContext;

    public BlePeripheralModule(ReactApplicationContext context) {
        super(context);
        this.reactContext = context;
    }

    @NonNull
    @Override
    public String getName() { return "BlePeripheral"; }

    @ReactMethod
    public void startAdvertising(String localName, String serviceUuid, String charUuid, String payload, Promise promise) {
        try {
            BluetoothManager bm = (BluetoothManager) reactContext.getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = bm.getAdapter();
            adapter.setName(localName);
            advertiser = adapter.getBluetoothLeAdvertiser();

            UUID svcUUID = UUID.fromString(serviceUuid);
            UUID chrUUID = UUID.fromString(charUuid);

            // Build GATT server with readable characteristic
            BluetoothGattService service = new BluetoothGattService(svcUUID, BluetoothGattService.SERVICE_TYPE_PRIMARY);
            BluetoothGattCharacteristic characteristic = new BluetoothGattCharacteristic(
                chrUUID,
                BluetoothGattCharacteristic.PROPERTY_READ,
                BluetoothGattCharacteristic.PERMISSION_READ
            );
            characteristic.setValue(payload.getBytes(StandardCharsets.UTF_8));
            service.addCharacteristic(characteristic);

            gattServer = bm.openGattServer(reactContext, new BluetoothGattServerCallback() {
                @Override
                public void onCharacteristicReadRequest(BluetoothDevice device, int requestId,
                        int offset, BluetoothGattCharacteristic ch) {
                    gattServer.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset,
                        ch.getValue());
                }
            });
            gattServer.addService(service);

            // A BLE advertisement is only 31 bytes. A 128-bit service UUID alone
            // is 16 bytes, so the device name will not fit in the primary packet
            // (that overflow is "Advertise failed: 1" = DATA_TOO_LARGE). Put the
            // UUID in the advertisement and the device name in the separate
            // 31-byte scan-response packet.
            AdvertiseSettings settings = new AdvertiseSettings.Builder()
                .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
                .setConnectable(true)
                .build();
            AdvertiseData data = new AdvertiseData.Builder()
                .addServiceUuid(new ParcelUuid(svcUUID))
                .setIncludeDeviceName(false)
                .build();
            AdvertiseData scanResponse = new AdvertiseData.Builder()
                .setIncludeDeviceName(true)
                .build();

            advertiseCallback = new AdvertiseCallback() {
                @Override public void onStartSuccess(AdvertiseSettings s) { promise.resolve(null); }
                @Override public void onStartFailure(int errorCode) { promise.reject("BLE_ADV_FAIL", "Advertise failed: " + errorCode); }
            };
            advertiser.startAdvertising(settings, data, scanResponse, advertiseCallback);
        } catch (Exception e) {
            promise.reject("BLE_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void stopAdvertising(Promise promise) {
        try {
            if (advertiser != null && advertiseCallback != null) {
                advertiser.stopAdvertising(advertiseCallback);
            }
            if (gattServer != null) {
                gattServer.close();
                gattServer = null;
            }
            promise.resolve(null);
        } catch (Exception e) {
            promise.reject("BLE_ERROR", e.getMessage());
        }
    }
}
