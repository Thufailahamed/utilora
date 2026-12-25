/** Scientific constants with their defining or CODATA 2018 values. */

export const PHYSICAL_CONSTANTS = {
  /** Standard gravity (exact, m/s²). */
  gravity: 9.80665,
  /** Newtonian constant of gravitation (CODATA 2018, m³ kg⁻¹ s⁻²). */
  gravitationalConstant: 6.6743e-11,
  /** Speed of light in vacuum (exact, m/s). */
  speedOfLight: 299792458,
  /** Planck constant (exact, J·s). */
  planck: 6.62607015e-34,
  /** Reduced Planck constant (J·s). */
  reducedPlanck: 1.054571817e-34,
  /** Boltzmann constant (exact, J/K). */
  boltzmann: 1.380649e-23,
  /** Avogadro constant (exact, mol⁻¹). */
  avogadro: 6.02214076e23,
  /** Molar gas constant (exact, J mol⁻¹ K⁻¹). */
  gasConstant: 8.31446261815324,
  /** Elementary charge (exact, C). */
  elementaryCharge: 1.602176634e-19,
  /** Electron mass (kg). */
  electronMass: 9.1093837015e-31,
  /** Proton mass (kg). */
  protonMass: 1.67262192369e-27,
  /** Vacuum permittivity (F/m). */
  vacuumPermittivity: 8.8541878128e-12,
  /** Vacuum permeability (H/m). */
  vacuumPermeability: 1.25663706212e-6,
  /** Stefan-Boltzmann constant (W m⁻² K⁻⁴). */
  stefanBoltzmann: 5.670374419e-8,
  /** Standard atmosphere (Pa). */
  standardAtmosphere: 101325,
  /** Earth mass (kg, nominal). */
  earthMass: 5.9722e24,
  /** Earth mean radius (m). */
  earthRadius: 6371000,
  /** Astronomical unit (m, exact). */
  astronomicalUnit: 149597870700,
  /** Seconds per day. */
  secondsPerDay: 86400,
} as const;

export const MATERIAL_CONSTANTS = {
  /** Water density near 4 °C (kg/m³). */
  waterDensity: 1000,
  /** Steel density (kg/m³, typical structural steel). */
  steelDensity: 7850,
  /** Concrete density (kg/m³, typical normal-weight). */
  concreteDensity: 2400,
  /** Air density at 20 °C, 101.325 kPa (kg/m³). */
  airDensity: 1.2041,
  /** Specific heat of water (J kg⁻¹ K⁻¹). */
  waterSpecificHeat: 4184,
  /** Specific heat of air at 20 °C (J kg⁻¹ K⁻¹). */
  airSpecificHeat: 1005,
} as const;

/** Standard acceleration of gravity used by weight and mechanics calculators. */
export const STANDARD_GRAVITY = PHYSICAL_CONSTANTS.gravity;
