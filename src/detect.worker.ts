import { detect, type Pixels } from './measure';
let image: Pixels;
self.onmessage = ({ data }) => {
  if (data.pixels) image = data.pixels;
  else self.postMessage(detect(image, data.point));
};
