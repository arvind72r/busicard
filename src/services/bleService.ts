/**
 * BLE service for beaming contacts.
 *
 * Architecture:
 *  - Sender: advertises a GATT server with a custom service + characteristic.
 *    The characteristic value is the JSON BeamPayload.
 *  - Receiver: scans for devices advertising our service UUID, connects,
 *    reads the characteristic, then disconnects.
 *
 * We use a fixed Service UUID so both sides can identify BusiCard peers.
 */

import { BleManager, Device, State } from 'react-native-ble-plx';
import { AppContact, InboxContact } from '../types';
import { encodePayload, decodePayload } from './beamPayload';
import uuid from 'react-native-uuid';
import { Platform, PermissionsAndroid, Permission } from 'react-native';

export const BUSICARD_SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
export const BUSICARD_CHAR_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

// On Android 12+ (API 31), BLUETOOTH_SCAN/CONNECT/ADVERTISE are runtime
// permissions that must be requested before any BLE operation. On older
// Android, BLE scanning requires location permission instead.
export async function ensureBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const api = typeof Platform.Version === 'number'
    ? Platform.Version
    : parseInt(String(Platform.Version), 10);

  const perms: Permission[] = api >= 31
    ? [
        'android.permission.BLUETOOTH_CONNECT' as Permission,
        'android.permission.BLUETOOTH_SCAN' as Permission,
        'android.permission.BLUETOOTH_ADVERTISE' as Permission,
      ]
    : ['android.permission.ACCESS_FINE_LOCATION' as Permission];

  const result = await PermissionsAndroid.requestMultiple(perms);
  return perms.every(p => result[p] === PermissionsAndroid.RESULTS.GRANTED);
}

// Singleton BLE manager
let manager: BleManager | null = null;
export function getBleManager(): BleManager {
  if (!manager) manager = new BleManager();
  return manager;
}

export async function waitForBleReady(): Promise<boolean> {
  return new Promise(resolve => {
    const sub = getBleManager().onStateChange(state => {
      if (state === State.PoweredOn) { sub.remove(); resolve(true); }
      if (state === State.Unsupported || state === State.Unauthorized) { sub.remove(); resolve(false); }
    }, true);
  });
}

export interface DiscoveredSender {
  deviceId: string;
  deviceName: string;
  cardName: string; // firstName+lastName from the advertisement local name
}

// Scan for BusiCard senders. Calls onFound for each unique peer found.
export function scanForSenders(
  onFound: (sender: DiscoveredSender) => void,
  onError: (e: Error) => void
): () => void {
  const seen = new Set<string>();
  getBleManager().startDeviceScan(
    [BUSICARD_SERVICE_UUID],
    { allowDuplicates: false },
    (err, device) => {
      if (err) { onError(err); return; }
      if (!device || seen.has(device.id)) return;
      seen.add(device.id);
      // Local name format: "BusiCard:<FirstName LastName>"
      const rawName = device.localName ?? device.name ?? '';
      const cardName = rawName.startsWith('BusiCard:')
        ? rawName.slice('BusiCard:'.length)
        : rawName || 'Unknown';
      onFound({ deviceId: device.id, deviceName: device.name ?? device.id, cardName });
    }
  );
  return () => getBleManager().stopDeviceScan();
}

// Receive a contact from a specific device by connecting and reading the characteristic.
export async function receiveFromDevice(deviceId: string, senderName: string): Promise<InboxContact | null> {
  const ble = getBleManager();
  let device: Device | null = null;
  try {
    device = await ble.connectToDevice(deviceId);
    await device.discoverAllServicesAndCharacteristics();
    const char = await device.readCharacteristicForService(BUSICARD_SERVICE_UUID, BUSICARD_CHAR_UUID);
    if (!char.value) return null;
    const json = atob(char.value);
    const payload = decodePayload(json);
    if (!payload) return null;
    return {
      id: uuid.v4() as string,
      source: 'bluetooth',
      senderDeviceName: senderName,
      receivedAt: new Date().toISOString(),
      contact: payload.contact,
    };
  } finally {
    if (device) await device.cancelConnection().catch(() => {});
  }
}

// NOTE: Advertising (acting as GATT server / peripheral) requires a native module.
// On Android this is done via BluetoothLeAdvertiser + GattServer in native code.
// On iOS, CBPeripheralManager is used.
// The JS side calls a NativeModule wrapper defined in android/app/src/main/java/.../BlePeripheralModule
// and ios/BusiCard/BlePeripheralModule. Stubs are provided; full implementation is in native files.
import { NativeModules } from 'react-native';
const { BlePeripheral } = NativeModules;

export async function startAdvertising(myCard: AppContact): Promise<void> {
  if (!BlePeripheral) {
    throw new Error('BlePeripheral native module not found. Run native build.');
  }
  const payload = encodePayload(myCard);
  // The name rides in the 31-byte BLE scan-response packet, so keep it short.
  // "BusiCard:" (9 chars) prefix lets the receiver recognize our peers.
  const name = `${myCard.firstName} ${myCard.lastName}`.trim().slice(0, 16);
  const localName = `BusiCard:${name}`;
  await BlePeripheral.startAdvertising(localName, BUSICARD_SERVICE_UUID, BUSICARD_CHAR_UUID, payload);
}

export async function stopAdvertising(): Promise<void> {
  if (BlePeripheral) await BlePeripheral.stopAdvertising();
}
