export const CHU_KY_MS = 6 * 3600 * 1000;

export function quyetDinhCapNhat({ laJunction, trangThai, bayGio, chuKyMs }) {
  if (laJunction || trangThai.vai === 'nguon') return { chay: false, canhBao: null };
  const kq = trangThai.ketQuaCuoi;
  const canhBao = kq && kq.ok === false ? `[agent-kit] Last automatic kit update (${kq.luc}) failed: ${kq.loi}. Notify the user.` : null;
  const lan = trangThai.lanKiemCuoi ? Date.parse(trangThai.lanKiemCuoi) : NaN;
  return { chay: Number.isNaN(lan) || bayGio - lan >= chuKyMs, canhBao };
}
