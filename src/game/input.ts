/** Dokunmatik tuşlar ile oyun sahnesi arasındaki paylaşılan durum. */
export interface TouchInput {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export const createTouchInput = (): TouchInput => ({ left: false, right: false, jump: false });
