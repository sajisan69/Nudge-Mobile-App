/*
 * Steps from the phone's own step sensor (Android). Works without Health Connect or Vivo Health:
 * Nüdge reads the sensor when open and every 15 minutes in the background.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface StepSensorPlugin {
  status(): Promise<{ sensor: boolean; permission: boolean; started: boolean }>;
  enable(): Promise<{ days: Record<string, number> }>;
  disable(): Promise<void>;
  read(): Promise<{ days: Record<string, number> }>;
}
const StepSensor = registerPlugin<StepSensorPlugin>('StepSensor');

export const phoneStepsSupported = Capacitor.getPlatform() === 'android';
export const phoneStepStatus = () => (phoneStepsSupported ? StepSensor.status() : Promise.resolve({ sensor: false, permission: false, started: false }));
export const enablePhoneSteps = () => StepSensor.enable().then(r => r.days);
export const disablePhoneSteps = () => StepSensor.disable().catch(() => {});
export const readPhoneSteps = () => StepSensor.read().then(r => r.days);
