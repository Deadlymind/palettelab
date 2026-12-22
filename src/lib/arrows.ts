const WAYS: Record<string, readonly [x: number, y: number] | undefined> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Where an arrow key points: one step to the side or down, as on a screen. */
export const arrow = (key: string): readonly [x: number, y: number] | undefined => WAYS[key];
