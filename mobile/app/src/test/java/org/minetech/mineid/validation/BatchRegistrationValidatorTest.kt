package org.minetech.mineid.validation

import org.junit.Assert.*
import org.junit.Test

class BatchRegistrationValidatorTest {

    private val validator = BatchRegistrationValidator()

    @Test
    fun `validateLicenseNumber returns Error for blank or short string`() {
        val emptyResult = validator.validateLicenseNumber("")
        assertTrue(emptyResult is ValidationResult.Error)
        assertEquals("License ID reference is required", (emptyResult as ValidationResult.Error).message)

        val shortResult = validator.validateLicenseNumber("AB")
        assertTrue(shortResult is ValidationResult.Error)
    }

    @Test
    fun `validateLicenseNumber returns Success for valid license ID`() {
        val result = validator.validateLicenseNumber("AML-NAS-2026-88")
        assertTrue(result is ValidationResult.Success)
    }

    @Test
    fun `validateWeight returns Error for negative, zero or non-numeric string`() {
        val zeroResult = validator.validateWeight("0")
        assertTrue(zeroResult is ValidationResult.Error)

        val negativeResult = validator.validateWeight("-50.0")
        assertTrue(negativeResult is ValidationResult.Error)

        val invalidResult = validator.validateWeight("abc")
        assertTrue(invalidResult is ValidationResult.Error)
    }

    @Test
    fun `validateWeight returns Success for positive valid weight`() {
        val result = validator.validateWeight("450.5")
        assertTrue(result is ValidationResult.Success)
    }

    @Test
    fun `validateGps returns Success for non-zero valid coordinates`() {
        val result = validator.validateGps(8.4904, 8.5201)
        assertTrue(result is ValidationResult.Success)
    }

    @Test
    fun `validatePhoto returns Error for empty photo reference`() {
        val result = validator.validatePhoto("")
        assertTrue(result is ValidationResult.Error)
    }
}
