package org.minetech.mineid.validation

sealed class ValidationResult {
    object Success : ValidationResult()
    data class Error(const val message: String) : ValidationResult()

    val isValid: Boolean get() = this is Success
}

/**
 * Pure Kotlin validator class containing zero Android framework dependencies.
 * Enforces inline field validation per DESIGN.md guidelines.
 */
class BatchRegistrationValidator {

    fun validateLicenseNumber(license: String?): ValidationResult {
        if (license.isNullOrBlank()) {
            return ValidationResult.Error("License ID reference is required")
        }
        val trimmed = license.trim()
        if (trimmed.length < 4) {
            return ValidationResult.Error("License ID reference must be at least 4 characters")
        }
        return ValidationResult.Success
    }

    fun validateMineralType(type: String?): ValidationResult {
        if (type.isNullOrBlank()) {
            return ValidationResult.Error("Mineral commodity type is required")
        }
        return ValidationResult.Success
    }

    fun validateWeight(weightStr: String?): ValidationResult {
        if (weightStr.isNullOrBlank()) {
            return ValidationResult.Error("Estimated weight is required")
        }
        val weight = weightStr.toDoubleOrNull()
        if (weight == null || weight <= 0) {
            return ValidationResult.Error("Estimated weight must be a positive number greater than 0 kg")
        }
        if (weight > 50000) {
            return ValidationResult.Error("Weight exceeds maximum single batch capacity (50,000 kg)")
        }
        return ValidationResult.Success
    }

    fun validateGps(lat: Double, lng: Double): ValidationResult {
        if (lat == 0.0 && lng == 0.0) {
            return ValidationResult.Error("Auto-captured GPS location is required")
        }
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            return ValidationResult.Error("Invalid GPS location coordinates")
        }
        return ValidationResult.Success
    }

    fun validatePhoto(photoPath: String?): ValidationResult {
        if (photoPath.isNullOrBlank()) {
            return ValidationResult.Error("Site extraction photo reference is required")
        }
        return ValidationResult.Success
    }
}
