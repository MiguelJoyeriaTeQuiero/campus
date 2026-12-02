'use strict';

function jpegSource(value, {maxLength,maxWidth,maxHeight,square=false}) {
  if (typeof value !== 'string' || value.length > maxLength) return null;
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return null;
  const bytes = Buffer.from(match[1],'base64');
  if (bytes.length < 12 || bytes.readUInt16BE() !== 0xffd8 || bytes.readUInt16BE(bytes.length-2) !== 0xffd9) return null;
  let validFrame = false;
  for (let pos=2; pos+4<=bytes.length;) {
    if (bytes[pos++]!==0xff) return null;
    while (bytes[pos]===0xff) pos++;
    const marker=bytes[pos++];
    if (pos+2>bytes.length) return null;
    const length=bytes.readUInt16BE(pos);
    if (length<2 || pos+length>bytes.length) return null;
    if ([0xc0,0xc1,0xc2].includes(marker)) {
      if (length<8) return null;
      const height=bytes.readUInt16BE(pos+3), width=bytes.readUInt16BE(pos+5);
      validFrame=width>0 && height>0 && width<=maxWidth && height<=maxHeight && (!square || width===height);
    }
    if (marker===0xda) return validFrame && pos+length<bytes.length-2 ? 'data:image/jpeg;base64,'+bytes.toString('base64') : null;
    pos+=length;
  }
  return null;
}

module.exports = {jpegSource};
