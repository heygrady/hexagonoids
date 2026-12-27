/// Bit-exact port of `@neat-evolution/utils@0.7.2` `hashString` (cyrb53 truncated)
/// + `pure-rand` `xoroshiro128plus` + `uniformInt(gen, 0, 0x7fffffff) / 0x80000000`.
#[derive(Clone, Debug)]
pub struct Rng {
    s01: u32,
    s00: u32,
    s11: u32,
    s10: u32,
}

/// Hash a JS string (UTF-16 code units) identically to `@neat-evolution/utils@0.7.2`.
pub fn hash_string(s: &str) -> u32 {
    let mut h1: u32 = 0xdeadbeef;
    let mut h2: u32 = 0x41c6ce57;
    for ch in s.encode_utf16() {
        let ch = ch as u32;
        h1 = (h1 ^ ch).wrapping_mul(0x9e3779b1);
        h2 = (h2 ^ ch).wrapping_mul(0x5f356495);
    }
    h1 = (h1 ^ (h1 >> 16)).wrapping_mul(0x85ebca6b);
    h1 ^= (h2 ^ (h2 >> 13)).wrapping_mul(0xc2b2ae35);
    h2 = (h2 ^ (h2 >> 16)).wrapping_mul(0x85ebca6b);
    h2 ^= (h1 ^ (h1 >> 13)).wrapping_mul(0xc2b2ae35);
    h2
}

/// Parse a seed string identically to `createRNG(seed)` in `@neat-evolution/utils@0.7.2`.
pub fn parse_seed(seed: &str) -> u32 {
    if let Some(rest) = seed.strip_prefix("__rng:") {
        if !rest.is_empty() && rest.bytes().all(|b| b.is_ascii_digit()) {
            if let Ok(n) = rest.parse::<u64>() {
                return n as u32;
            }
        }
    }
    hash_string(seed)
}

impl Rng {
    #[inline]
    pub fn from_seed_str(seed: &str) -> Self {
        Self::from_u32(parse_seed(seed))
    }

    /// Matches `xoroshiro128plus(seed)` -> `new XoroShiro128Plus(-1, ~seed, seed | 0, 0)`.
    #[inline]
    pub fn from_u32(seed: u32) -> Self {
        Self {
            s01: u32::MAX, // -1
            s00: !seed,
            s11: seed,
            s10: 0,
        }
    }

    #[inline]
    pub fn next_u32(&mut self) -> u32 {
        let out = self.s00.wrapping_add(self.s10);
        let a0 = self.s10 ^ self.s00;
        let a1 = self.s11 ^ self.s01;
        let s00 = self.s00;
        let s01 = self.s01;
        self.s00 = (s00 << 24) ^ (s01 >> 8) ^ a0 ^ (a0 << 16);
        self.s01 = (s01 << 24) ^ (s00 >> 8) ^ a1 ^ ((a1 << 16) | (a0 >> 16));
        self.s10 = (a1 << 5) ^ (a0 >> 27);
        self.s11 = (a0 << 5) ^ (a1 >> 27);
        out
    }

    /// Matches `uniformInt(generator, 0, 0x7fffffff) / 0x80000000`.
    #[inline]
    pub fn gen(&mut self) -> f64 {
        let v = self.next_u32() & 0x7fff_ffff;
        (v as f64) / 2147483648.0
    }
}
