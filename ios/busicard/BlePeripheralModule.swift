import Foundation
import CoreBluetooth

@objc(BlePeripheral)
class BlePeripheralModule: NSObject, CBPeripheralManagerDelegate {
    private var peripheralManager: CBPeripheralManager?
    private var characteristic: CBMutableCharacteristic?
    private var pendingPromise: RCTPromiseResolveBlock?
    private var pendingReject: RCTPromiseRejectBlock?
    private var payloadData: Data?

    @objc
    func startAdvertising(_ localName: String, serviceUuid: String, charUuid: String,
                          payload: String, resolve: @escaping RCTPromiseResolveBlock,
                          reject: @escaping RCTPromiseRejectBlock) {
        self.pendingPromise = resolve
        self.pendingReject = reject
        self.payloadData = payload.data(using: .utf8)

        let svcUUID = CBUUID(string: serviceUuid)
        let chrUUID = CBUUID(string: charUuid)

        characteristic = CBMutableCharacteristic(
            type: chrUUID,
            properties: .read,
            value: payloadData,
            permissions: .readable
        )

        let service = CBMutableService(type: svcUUID, primary: true)
        service.characteristics = [characteristic!]

        peripheralManager = CBPeripheralManager(delegate: self, queue: nil)
        // Actual advertising starts in peripheralManagerDidUpdateState once powered on
        objc_setAssociatedObject(self, "pendingService", service, .OBJC_ASSOCIATION_RETAIN)
        objc_setAssociatedObject(self, "pendingLocalName", localName, .OBJC_ASSOCIATION_RETAIN)
    }

    func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) {
        guard peripheral.state == .poweredOn else {
            pendingReject?("BLE_ERROR", "Bluetooth not powered on", nil)
            return
        }
        if let service = objc_getAssociatedObject(self, "pendingService") as? CBMutableService {
            peripheral.add(service)
        }
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didAdd service: CBService, error: Error?) {
        if let error = error { pendingReject?("BLE_ERROR", error.localizedDescription, error); return }
        let localName = objc_getAssociatedObject(self, "pendingLocalName") as? String ?? "BusiCard"
        peripheral.startAdvertising([
            CBAdvertisementDataLocalNameKey: localName,
            CBAdvertisementDataServiceUUIDsKey: [service.uuid],
        ])
        pendingPromise?(NSNull())
        pendingPromise = nil
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didReceiveRead request: CBATTRequest) {
        request.value = payloadData
        peripheral.respond(to: request, withResult: .success)
    }

    @objc
    func stopAdvertising(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        peripheralManager?.stopAdvertising()
        peripheralManager = nil
        resolve(NSNull())
    }

    @objc static func requiresMainQueueSetup() -> Bool { false }
}
