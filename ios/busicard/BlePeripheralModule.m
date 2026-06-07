#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(BlePeripheral, NSObject)
RCT_EXTERN_METHOD(startAdvertising:(NSString *)localName
                  serviceUuid:(NSString *)serviceUuid
                  charUuid:(NSString *)charUuid
                  payload:(NSString *)payload
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(stopAdvertising:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
@end
