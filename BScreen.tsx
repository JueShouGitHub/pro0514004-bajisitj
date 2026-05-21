import WebView from 'react-native-webview';
import { useRef } from 'react';
import { BackHandler, Linking, ToastAndroid } from 'react-native';
import appsFlyer from 'react-native-appsflyer';
import DeviceInfo from 'react-native-device-info';
import RNFS from 'react-native-fs';
import { CameraRoll } from '@react-native-camera-roll/camera-roll';

export default function BScreen({ data }: { data: any }) {
  const wvRef = useRef<WebView>(null);
  BackHandler.addEventListener('hardwareBackPress', () => {
    if (wvRef.current) {
      wvRef.current.goBack();
      return true;
    }
    return false;
  });

  const saveBase64Image = async (dataUrl: string) => {
    try {
      // console.log('Saving base64 image...');
      const match = dataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
      if (!match) {
        console.error('Invalid base64 image format');
        return;
      }
      const [, imageType, base64Data] = match;
      const fileName = `image_${Date.now()}.${imageType}`;
      const tempPath = `${RNFS.ExternalCachesDirectoryPath}/${fileName}`;
      await RNFS.writeFile(tempPath, base64Data, 'base64');
      // console.log('Image saved to temp path:', tempPath);
      await CameraRoll.save(`file://${tempPath}`, { type: 'photo' });
      ToastAndroid.show('Image saved to camera roll successfully', ToastAndroid.SHORT);

      await RNFS.unlink(tempPath);
      // console.log('Temp file cleaned up');
    } catch (error) {
      console.error('Failed to save image:', error);
    }
  }

  return (
    // eslint-disable-next-line react/self-closing-comp
    <WebView
      // eslint-disable-next-line react-native/no-inline-styles
      style={{ flex: 1 }}
      ref={wvRef}
      source={{ uri: data.toUrl }}
      injectedJavaScript={data.config}
      injectedJavaScriptBeforeContentLoaded={data.config}
      userAgent={DeviceInfo.getUserAgentSync() + ' ' + data.userAgent}
      onOpenWindow={async (syntheticEvent) => {
        const { nativeEvent } = syntheticEvent;
        const { targetUrl } = nativeEvent;
        console.log('New window requested:', targetUrl);
        await Linking.openURL(targetUrl);
      }}
      onFileDownload={async (syntheticEvent) => {
        //const { downloadUrl } = syntheticEvent;
        console.log(syntheticEvent);
      }}
      onShouldStartLoadWithRequest={request => {
        console.log(request.url);
        if (request.url.includes('.apk')) {
          Linking.openURL(request.url);
          return false;
        }
        return true;
      }}
      onMessage={async event => {
        const d = JSON.parse(event.nativeEvent.data);
        console.log(d);
        if (d['event'] == 'openWindow') {
          await Linking.openURL(d['params']['url']);
        } else if (d['type'] === 'base64_image') {
          await saveBase64Image(d['data']);
        } else {
          appsFlyer.logEvent(d['event'], d['params']);
        }
      }}
    ></WebView>
  );
}
