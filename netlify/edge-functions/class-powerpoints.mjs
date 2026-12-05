import { getStore } from '@netlify/blobs';
import { chunkBytes, createPowerPointsHandler } from '../lib/class-powerpoints-access.mjs';

const read = async key => {
  const store = getStore({ name: 'class-powerpoints', region: 'eu-central-1' });
  const meta = await store.get('manifest/' + key, { type: 'json' });
  if (!meta || !Number.isSafeInteger(meta.size) || meta.size < 0 || !/^[a-f0-9]{64}$/.test(meta.revision)) return null;
  return {
    size: meta.size,
    open(start, end) {
      let offset = start;
      return new ReadableStream({
        async pull(controller) {
          if (offset > end) { controller.close(); return; }
          const index = Math.floor(offset / chunkBytes);
          const chunk = await store.get('data/' + meta.revision + '/' + index, { type: 'arrayBuffer' });
          if (!chunk) throw new Error('Missing class media chunk');
          const inside = offset % chunkBytes;
          const length = Math.min(chunk.byteLength - inside, end - offset + 1);
          if (length <= 0) throw new Error('Invalid class media chunk');
          controller.enqueue(new Uint8Array(chunk, inside, length));
          offset += length;
        },
      });
    },
  };
};

export default createPowerPointsHandler(read);

export const config = { path: '/class-powerpoints/*' };
