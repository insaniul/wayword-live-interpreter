import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToInt16Pcm,
  computeRmsLevel,
  downsampleFloat32,
  float32ToInt16Pcm,
  int16PcmToBase64,
  int16PcmToFloat32,
} from './audioPcm';

test('float32ToInt16Pcm clamps out-of-range samples safely', () => {
  const samples = new Float32Array([-2.5, -1, 0, 0.5, 1, 3.0]);
  const pcm = float32ToInt16Pcm(samples);
  assert.deepEqual(Array.from(pcm), [-32768, -32768, 0, 16384, 32767, 32767]);
});

test('int16 PCM base64 round-trip preserves values', () => {
  const original = new Int16Array([-32768, -1024, 0, 512, 16384, 32767]);
  const encoded = int16PcmToBase64(original);
  const decoded = base64ToInt16Pcm(encoded);
  assert.deepEqual(Array.from(decoded), Array.from(original));
});

test('int16PcmToFloat32 reconstructs normalized floats', () => {
  const pcm = new Int16Array([-32768, 0, 32767]);
  const floats = int16PcmToFloat32(pcm);
  assert.equal(floats[0], -1);
  assert.equal(floats[1], 0);
  assert.ok(Math.abs(floats[2] - 1) < 1e-4);
});

test('downsampleFloat32 converts 48kHz to 16kHz at expected length', () => {
  const input = new Float32Array(4800);
  for (let i = 0; i < input.length; i++) {
    input[i] = Math.sin((2 * Math.PI * i) / 48);
  }
  const output = downsampleFloat32(input, 48000, 16000);
  assert.equal(output.length, 1600);
  assert.ok(Math.abs(output[0]) < 1e-4);
});

test('computeRmsLevel returns 0 for silence and caps at 1 for loud input', () => {
  assert.equal(computeRmsLevel(new Float32Array(0)), 0);
  assert.equal(computeRmsLevel(new Float32Array([0, 0, 0, 0])), 0);
  assert.equal(computeRmsLevel(new Float32Array([1, -1, 1, -1])), 1);
  const speech = new Float32Array([0.1, -0.1, 0.1, -0.1]);
  assert.ok(Math.abs(computeRmsLevel(speech) - 0.4) < 1e-4);
});
