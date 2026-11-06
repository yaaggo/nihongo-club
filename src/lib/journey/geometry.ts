// The wallpaper is 2560 × 1440. Keep its exact aspect ratio in the SVG so
// xMidYMid slice and CSS background-size: cover use the same crop at every size.
export const JOURNEY_CANVAS_WIDTH = 1672;
export const JOURNEY_CANVAS_HEIGHT = JOURNEY_CANVAS_WIDTH * 1440 / 2560;
export const FUJI_SUMMIT: [number, number] = [1380, 380];

// Celular em pe: fundo vertical 941 x 1670 (lanternas nas colinas, torii embaixo, Fuji no alto). O caminho sobe do torii pelas lanternas ate o cume; o SVG usa o mesmo recorte (slice) da imagem.
export const JOURNEY_MOBILE_WIDTH = 941;
export const JOURNEY_MOBILE_HEIGHT = 1670;
export const MOBILE_ANCHORS: Array<[number, number]> = [[330, 1350], [272, 1097], [735, 893], [312, 733], [715, 538], [290, 520], [650, 305]];
