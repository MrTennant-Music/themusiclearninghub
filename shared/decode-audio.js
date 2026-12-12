(function (root) {
  "use strict";

  const MLH = root.MLH = root.MLH || {};
  let needsMp42;

  // Like decodeAudioData, this consumes the supplied playback buffer.
  MLH.decodeAudioSample = async function decodeAudioSample(context, bytes) {
    if (bytes.byteLength < 28 || needsMp42 === false) return context.decodeAudioData(bytes);
    const header = new DataView(bytes, 0, 28);
    if (header.getUint32(0) !== 28 || header.getUint32(4) !== 0x66747970 || // ftyp
        header.getUint32(8) !== 0x4d344120 || header.getUint32(24) !== 0x69736f32) { // M4A … iso2
      return context.decodeAudioData(bytes);
    }

    // Some WebKit builds play these AAC files in <audio> but reject them in
    // Web Audio unless the MPEG-4 compatibility list includes mp42. Probe
    // with a copy because even an unsuccessful decode can detach its input.
    if (!needsMp42) {
      try {
        const decoded = await context.decodeAudioData(bytes.slice(0));
        needsMp42 = false;
        return decoded;
      } catch (error) {
        if (error.name !== "EncodingError") throw error;
      }
    }
    header.setUint32(24, 0x6d703432); // mp42, confined to the in-memory file type box
    const decoded = await context.decodeAudioData(bytes);
    needsMp42 = true;
    return decoded;
  };
})(window);
