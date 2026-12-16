/**
 * Algorithm identifiers shared with contracts/src/PQAlgorithms.sol.
 * Keep the two tables in sync; a unit test checks the sizes against the library.
 */
export const ALG_ID = {
  "ML-DSA-44": 0x0001,
  "ML-DSA-65": 0x0002,
  "ML-DSA-87": 0x0003,
  "SLH-DSA-SHA2-128s": 0x0010,
  "SLH-DSA-SHA2-128f": 0x0011,
  "SLH-DSA-SHAKE-128s": 0x0012,
  "SLH-DSA-SHAKE-128f": 0x0013,
  "ML-KEM-512": 0x0020,
  "ML-KEM-768": 0x0021,
  "ML-KEM-1024": 0x0022,
} as const;

export type AlgName = keyof typeof ALG_ID;

export const ALG_NAME_BY_ID: Record<number, AlgName> = Object.fromEntries(
  Object.entries(ALG_ID).map(([k, v]) => [v, k as AlgName]),
);
