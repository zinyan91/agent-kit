import path from 'node:path';

const cungCho = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

export const nhanVai = (kit, nhaKit) => (cungCho(kit, nhaKit) ? 'dung' : 'nguon');

export function quyetDinhNhaKit(trang, kit) {
  if (trang.loai === 'khong-co') return { loai: 'tao' };
  if (trang.loai === 'junction' && cungCho(trang.dichJunction, kit)) return { loai: 'giu' };
  if (trang.loai === 'junction') return { loai: 'xung-dot', lyDo: `junction points to ${trang.dichJunction}` };
  return { loai: 'xung-dot', lyDo: trang.loai === 'thu-muc' ? 'directory already exists (older clone?)' : 'a file with this name already exists' };
}
