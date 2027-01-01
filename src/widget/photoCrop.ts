import { initialFraming, placePhoto, type PhotoFraming, type Size } from '../domain/photo/framing.ts';

export type Crop = Readonly<{ originX: number; originY: number; width: number; height: number }>;

/** 調整した位置の写真を、正方形に切り出す手順。photo の大きさにし、rotation だけ回してから切り出す。 */
export function squareCrop(framing: PhotoFraming | null, image: Size, side: number) {
  const { width, height, rotation, translateX, translateY } = placePhoto(framing ?? initialFraming(image.width / image.height), { width: side, height: side });
  return {
    resize: { width: Math.round(width), height: Math.round(height) },
    rotation,
    /** canvas は、回した後の画像の大きさ。回すと、はみ出さないように広がる */
    crop: (canvas: Size): Crop => {
      const origin = (length: number, translate: number) => Math.round(Math.min(Math.max(0, length / 2 - translate - side / 2), Math.max(0, length - side)));
      return {
        originX: origin(canvas.width, translateX), originY: origin(canvas.height, translateY),
        width: Math.min(side, canvas.width), height: Math.min(side, canvas.height),
      };
    },
  };
}
