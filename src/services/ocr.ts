import TextRecognition from '@react-native-ml-kit/text-recognition';
import { AppContact } from '../types';
import { parseCardText } from './cardParser';

// Recognize a business card image and parse it into structured fields.
// The parsing logic lives in the pure, unit-testable cardParser module.
export async function recognizeCardText(imageUri: string): Promise<Partial<AppContact>> {
  const result = await TextRecognition.recognize(imageUri);
  return parseCardText(result.text);
}
