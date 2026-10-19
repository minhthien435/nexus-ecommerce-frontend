// Bảng mã hành chính Việt Nam (mã Tổng cục Thống kê, giống ví dụ "79" / "769" trong API doc §3.2).
// File tĩnh public/data/vn-locations.json (~80KB nén), chỉ tải khi cần (form địa chỉ), tải 1 lần rồi dùng lại.
// Nguồn: provinces.open-api.vn (63 tỉnh, trước sắp xếp 2025). Dạng [mã, tên, con[]].

type RawWard = [code: string, name: string]
type RawDistrict = [code: string, name: string, wards: RawWard[]]
type RawProvince = [code: string, name: string, districts: RawDistrict[]]

export interface LocationOption {
  code: string
  name: string
}

export interface Locations {
  provinces: LocationOption[]
  districtsOf: (provinceCode: string) => LocationOption[]
  wardsOf: (provinceCode: string, districtCode: string) => LocationOption[]
  /** "1 Võ Văn Ngân, Phường Linh Trung, Thành phố Thủ Đức, Thành phố Hồ Chí Minh" */
  format: (address: { addressLine: string; provinceCode: string; districtCode: string; wardCode: string }) => string
}

const toOption = ([code, name]: [string, string, ...unknown[]]): LocationOption => ({ code, name })

let cache: Promise<Locations> | null = null

export function loadLocations(): Promise<Locations> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/vn-locations.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`locations ${res.status}`)
      return res.json() as Promise<RawProvince[]>
    })
    .then((raw): Locations => {
      const province = (code: string) => raw.find((p) => p[0] === code)
      const district = (p: string, d: string) => province(p)?.[2].find((x) => x[0] === d)
      return {
        provinces: raw.map(toOption),
        districtsOf: (p) => (province(p)?.[2] ?? []).map(toOption),
        wardsOf: (p, d) => (district(p, d)?.[2] ?? []).map(toOption),
        format: ({ addressLine, provinceCode, districtCode, wardCode }) =>
          [
            addressLine,
            district(provinceCode, districtCode)?.[2].find((w) => w[0] === wardCode)?.[1],
            district(provinceCode, districtCode)?.[1],
            province(provinceCode)?.[1],
          ]
            .filter(Boolean)
            .join(', '),
      }
    })
    .catch((error: unknown) => {
      // Lỗi mạng: cho phép thử lại ở lần gọi sau
      cache = null
      throw error
    })
  return cache
}
