import { useState } from 'react';
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_OPTIONS,
} from '../data/initialData';
import PhoneValidationFeedback from './PhoneValidationFeedback';

export default function ParticipantFieldsGroup({
  prefix,
  values,
  errors = {},
  requiredFields = [],
  onChange,
  showCollege = true,
}) {
  const [phoneTouched, setPhoneTouched] = useState(false);
  const isFieldRequired = (key) =>
    requiredFields.length === 0 || requiredFields.includes(key);

  const selectedDept = DEPARTMENT_OPTIONS.includes(values.department)
    ? values.department
    : values.department
      ? 'Other'
      : '';

  const customDeptValue =
    selectedDept === 'Other'
      ? values.customDepartment ??
        (DEPARTMENT_OPTIONS.includes(values.department)
          ? ''
          : values.department)
      : '';

  function inputClass(fieldError) {
    return `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:ring-2 ${
      fieldError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
    }`;
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
      <div>
        <label
          htmlFor={`${prefix}-name`}
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Full Name {isFieldRequired('name') && <span className="text-red-500">*</span>}
        </label>
        <input
          id={`${prefix}-name`}
          type="text"
          value={values.name || ''}
          onChange={(e) => onChange('name', e.target.value)}
          placeholder="Enter full name"
          className={inputClass(errors.name)}
        />
        {errors.name && (
          <p className="mt-1 text-xs text-red-600">{errors.name}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-email`}
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Email Address {isFieldRequired('email') && <span className="text-red-500">*</span>}
        </label>
        <input
          id={`${prefix}-email`}
          type="email"
          value={values.email || ''}
          onChange={(e) => onChange('email', e.target.value)}
          placeholder="student@college.edu"
          className={inputClass(errors.email)}
        />
        {errors.email && (
          <p className="mt-1 text-xs text-red-600">{errors.email}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-phone`}
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Phone Number {isFieldRequired('phone') && <span className="text-red-500">*</span>}
        </label>
        <input
          id={`${prefix}-phone`}
          type="tel"
          inputMode="numeric"
          value={values.phone || ''}
          onChange={(e) => {
            setPhoneTouched(true);
            onChange('phone', e.target.value);
          }}
          onBlur={() => setPhoneTouched(true)}
          placeholder="10-digit Indian mobile number"
          className={inputClass(errors.phone)}
        />
        <PhoneValidationFeedback
          value={values.phone || ''}
          error={errors.phone}
          required={isFieldRequired('phone')}
          touched={phoneTouched}
        />
      </div>

      <div>
        <label
          htmlFor={`${prefix}-usn`}
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          USN / Student ID {isFieldRequired('usn') && <span className="text-red-500">*</span>}
        </label>
        <input
          id={`${prefix}-usn`}
          type="text"
          value={values.usn || ''}
          onChange={(e) => onChange('usn', e.target.value.toUpperCase())}
          placeholder="e.g., 1TD24CS001"
          className={inputClass(errors.usn)}
        />
        {errors.usn && (
          <p className="mt-1 text-xs text-red-600">{errors.usn}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-department`}
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Department {isFieldRequired('department') && <span className="text-red-500">*</span>}
        </label>
        <select
          id={`${prefix}-department`}
          value={selectedDept}
          onChange={(e) => {
            const val = e.target.value;
            onChange('department', val);
            if (val !== 'Other') {
              onChange('customDepartment', '');
            }
          }}
          className={inputClass(errors.department)}
        >
          <option value="">Select department</option>
          {DEPARTMENT_OPTIONS.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
        {errors.department && (
          <p className="mt-1 text-xs text-red-600">{errors.department}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-year`}
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Academic Year {isFieldRequired('academicYear') && <span className="text-red-500">*</span>}
        </label>
        <select
          id={`${prefix}-year`}
          value={values.academicYear || ''}
          onChange={(e) => onChange('academicYear', e.target.value)}
          className={inputClass(errors.academicYear)}
        >
          <option value="">Select academic year</option>
          {ACADEMIC_YEAR_OPTIONS.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
        {errors.academicYear && (
          <p className="mt-1 text-xs text-red-600">{errors.academicYear}</p>
        )}
      </div>

      {selectedDept === 'Other' && (
        <div className="sm:col-span-2">
          <label
            htmlFor={`${prefix}-custom-dept`}
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Custom Department Name <span className="text-red-500">*</span>
          </label>
          <input
            id={`${prefix}-custom-dept`}
            type="text"
            value={customDeptValue}
            onChange={(e) => onChange('customDepartment', e.target.value)}
            placeholder="Enter your department name"
            className={inputClass(errors.customDepartment)}
          />
          {errors.customDepartment && (
            <p className="mt-1 text-xs text-red-600">
              {errors.customDepartment}
            </p>
          )}
        </div>
      )}

      {showCollege && (
        <div className="sm:col-span-2">
          <label
            htmlFor={`${prefix}-college`}
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            College Name {isFieldRequired('college') && <span className="text-red-500">*</span>}
          </label>
          <input
            id={`${prefix}-college`}
            type="text"
            value={values.college || ''}
            onChange={(e) => onChange('college', e.target.value)}
            placeholder="Enter your college or institution name"
            className={inputClass(errors.college)}
          />
          {errors.college && (
            <p className="mt-1 text-xs text-red-600">{errors.college}</p>
          )}
        </div>
      )}
    </div>
  );
}
