// 裏で起動されたときにも補充が動くよう、画面より先に登録する。
import './src/notifications/refill.ts';
import 'expo-router/entry';
import { writeTrial } from './src/widget/trial.ts';

writeTrial();
