/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import { readFileSync } from 'node:fs'
export function validateSite(s) {
  const keys = ['name', 'hours', 'address', 'phone', 'notice']
  if (
    !Number.isSafeInteger(s.version) ||
    Object.keys(s).some((k) => ![...keys, 'services', 'version'].includes(k)) ||
    keys.some((k) => typeof s[k] !== 'string' || s[k].length > 100) ||
    !s.name.trim() ||
    Object.keys(s.services).sort().join('') !== 'ABCD' ||
    Object.values(s.services).some((v) => typeof v !== 'string' || !v.trim() || v.length > 12) ||
    new Set(Object.values(s.services)).size !== 4
  )
    throw Error('请检查门店名称和四个不同的品类名称')
  return s
}
export const loadSite = () =>
  validateSite(JSON.parse(readFileSync(new URL('./site.json', import.meta.url), 'utf8')))
