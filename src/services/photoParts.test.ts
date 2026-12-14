import { expect, test } from "vitest";
import { findPhotoParts } from "./photoParts";

test("separates colored and neutral pieces and ignores a dark frame edge", () => {
  const width = 100;
  const height = 100;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (y < 4 || (x >= 60 && x < 75 && y >= 55 && y < 70)) {
        data.fill(70, i, i + 3);
      } else if (x >= 20 && x < 30 && y >= 10 && y < 20) {
        data.set([255, 210, 40], i);
      }
    }
  }
  expect(findPhotoParts({ data, width, height } as ImageData).map(({ left, top, right, bottom }) =>
    [left, top, right, bottom]
  )).toEqual([[20, 10, 29, 19], [60, 55, 74, 69]]);
});

test("a soft shadow between touching pieces does not merge them", () => {
  const width = 100;
  const height = 60;
  // Dark wood table (cast removed by the background estimate).
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([80, 70, 55, 255], i);
  const paint = (x0: number, x1: number, rgb: number[]) => {
    for (let y = 20; y < 40; y++) for (let x = x0; x < x1; x++) data.set(rgb, (y * width + x) * 4);
  };
  paint(20, 40, [88, 42, 18]); // reddish-brown hat
  paint(40, 50, [63, 55, 43]); // shadow: same tint, ~79% brightness
  paint(50, 70, [200, 30, 20]); // red brick
  expect(findPhotoParts({ data, width, height } as ImageData).map(({ left, right }) => [left, right]))
    .toEqual([[20, 39], [50, 69]]);
});

test("a close-up of one piece filling the frame is not split into its holes", () => {
  const width = 100;
  const height = 100;
  // Pale paper at the edge; a red brick covers most of the frame, so the whole-frame median is red.
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const brick = x >= 8 && x < 92 && y >= 8 && y < 92;
      const hole = (x - 30) ** 2 + (y - 50) ** 2 < 36 || (x - 70) ** 2 + (y - 50) ** 2 < 36;
      data.set(hole ? [60, 10, 10, 255] : brick ? [200, 30, 20, 255] : [170, 170, 165, 255], (y * width + x) * 4);
    }
  }
  expect(findPhotoParts({ data, width, height } as ImageData)).toEqual([]);
});
