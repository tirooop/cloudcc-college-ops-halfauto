# CloudCC College Application CRM System - Unified Contact Management Design

## Project Progress Summary

1. **Frontend System Completed**: 26 pages fully implemented, including student dashboard, advisor management, application timeline, task management and other core features
2. **Backend Java Classes Foundation**: UserRegistrationService has dashboard data query logic, ContactService is a blank template awaiting development
3. **Database Design Requirements**: Need to create complete CloudCC objects and fields to support registration/login, unified contact management, student-parent relationships, etc.

---

## Core Object Design - Unified Contact Management Approach

### 1. User Authentication Object (Users)

**Object Name**: `Users`  
**Purpose**: Manage system authentication for all users (students, parents, advisors, admins)

#### Field Design:
| Field Name | Field Type | Description | Required |
|------------|------------|-------------|----------|
| email | E (Email) | Login email | ✓ |
| password_hash | ENC (Encrypted Text-Storage) | Encrypted password | ✓ |
| user_type | L (Picklist-Single) | User type: Student\r\nParent\r\nAdvisor\r\nAdmin | ✓ |
| status | L (Picklist-Single) | Status: Active\r\nInactive\r\nSuspended | ✓ |
| last_login | F (Date/Time) | Last login time | |
| email_verified | B (Checkbox) | Email verified | |
| created_date | F (Date/Time) | Creation time | ✓ |
| updated_date | F (Date/Time) | Update time | |

### 2. Unified Contacts Object (Contacts)

**Object Name**: `Contacts`  
**Purpose**: Unified management of all people in the system (Students, Parents, Teachers, Admissions Officers, etc.)

#### Field Design:
| Field Name | Field Type | Description | Required |
|------------|------------|-------------|----------|
| user_id | Y (Lookup) | Link to Users object (if system user) | |
| contact_type | L (Picklist-Single) | Contact type: Student\r\nParent\r\nAdvisor\r\nTeacher\r\nCounselor\r\nAdmissions Officer\r\nRecommender\r\nAlumni\r\nOther | ✓ |
| first_name | S (Text) | First name | ✓ |
| last_name | S (Text) | Last name | ✓ |
| email | E (Email) | Email address | |
| phone | H (Phone) | Primary phone | |
| mobile_phone | H (Phone) | Mobile phone | |
| work_phone | H (Phone) | Work phone | |
| title | S (Text) | Job title/position | |
| organization | S (Text) | School/Institution/Company | |
| department | S (Text) | Department | |
| address | AD (Address) | Primary address | |
| date_of_birth | D (Date) | Date of birth | |
| gender | L (Picklist-Single) | Gender: Male\r\nFemale\r\nOther\r\nPrefer not to say | |
| nationality | S (Text) | Nationality | |
| preferred_contact_method | L (Picklist-Single) | Preferred contact: Email\r\nPhone\r\nText Message\r\nIn Person | |
| notes | X (Text Area) | General notes | |
| last_contact_date | D (Date) | Last contact date | |
| status | L (Picklist-Single) | Status: Active\r\nInactive | ✓ |
| avatar | IMG (Image) | Profile picture | |
| created_date | F (Date/Time) | Creation time | ✓ |
| updated_date | F (Date/Time) | Update time | |

### 3. Contact Relationships Object (Contact_Relationships)

**Object Name**: `Contact_Relationships`  
**Purpose**: Manage relationships between contacts (Parent-Student, Student-Advisor, etc.)

#### Field Design:
| Field Name | Field Type | Description | Required |
|------------|------------|-------------|----------|
| primary_contact_id | Y (Lookup) | Primary contact (Contacts object) | ✓ |
| related_contact_id | Y (Lookup) | Related contact (Contacts object) | ✓ |
| relationship_type | L (Picklist-Single) | Relationship: Parent-Child\r\nStudent-Advisor\r\nStudent-Teacher\r\nStudent-Counselor\r\nRecommender-Student\r\nOther | ✓ |
| relationship_status | L (Picklist-Single) | Status: Active\r\nInactive\r\nPending | ✓ |
| start_date | D (Date) | Relationship start date | |
| end_date | D (Date) | Relationship end date | |
| notes | X (Text Area) | Relationship notes | |
| created_date | F (Date/Time) | Creation time | ✓ |

### 4. Student Profiles Object (Student_Profiles)

**Object Name**: `Student_Profiles`  
**Purpose**: Store detailed academic information specific to students

#### Field Design:
| Field Name | Field Type | Description | Required |
|------------|------------|-------------|----------|
| contact_id | Y (Lookup) | Link to Contacts object | ✓ |
| student_id | S (Text) | Student ID number | ✓ |
| current_grade | L (Picklist-Single) | Grade: 9th Grade\r\n10th Grade\r\n11th Grade\r\n12th Grade\r\nGraduated | ✓ |
| graduation_year | N (Number) | Graduation year | ✓ |
| school_name | S (Text) | Current school name | ✓ |
| school_type | L (Picklist-Single) | School type: Public\r\nPrivate\r\nInternational\r\nHomeschool | |
| gpa | N (Number) | GPA score | |
| gpa_scale | L (Picklist-Single) | GPA scale: 4.0 Scale\r\n5.0 Scale\r\n100 Point Scale\r\nOther | |
| class_rank | N (Number) | Class rank | |
| class_size | N (Number) | Total class size | |
| sat_score | N (Number) | SAT total score | |
| sat_math | N (Number) | SAT Math score | |
| sat_verbal | N (Number) | SAT Verbal score | |
| act_score | N (Number) | ACT composite score | |
| toefl_score | N (Number) | TOEFL score | |
| ielts_score | N (Number) | IELTS score | |
| ap_courses | Q (Picklist-Multi) | AP courses taken | |
| ib_courses | Q (Picklist-Multi) | IB courses taken | |
| intended_major | S (Text) | Intended major | |
| career_goals | X (Text Area) | Career goals | |
| extracurriculars | A (Rich Text) | Extracurricular activities | |
| awards_honors | A (Rich Text) | Awards and honors | |
| work_experience | A (Rich Text) | Work experience | |
| volunteer_experience | A (Rich Text) | Volunteer experience | |
| personal_statement | A (Rich Text) | Personal statement | |
| application_status | L (Picklist-Single) | Application status: Planning\r\nIn Progress\r\nSubmitted\r\nCompleted | ✓ |

### 5. Parent Profiles Object (Parent_Profiles)

**Object Name**: `Parent_Profiles`  
**Purpose**: Store detailed information specific to parents/guardians

#### Field Design:
| Field Name | Field Type | Description | Required |
|------------|------------|-------------|----------|
| contact_id | Y (Lookup) | Link to Contacts object | ✓ |
| occupation | S (Text) | Occupation | |
| employer | S (Text) | Employer | |
| education_level | L (Picklist-Single) | Education: High School\r\nBachelor's Degree\r\nMaster's Degree\r\nDoctoral Degree\r\nOther | |
| annual_income | L (Picklist-Single) | Income range: Under $50,000\r\n$50,000-$100,000\r\n$100,000-$200,000\r\nOver $200,000\r\nPrefer not to say | |
| emergency_contact | B (Checkbox) | Is emergency contact | |
| financial_responsibility | B (Checkbox) | Financial responsibility | |
| college_alumni | S (Text) | Alumni of colleges | |
| involvement_level | L (Picklist-Single) | Involvement: High\r\nMedium\r\nLow | |

### 6. Colleges Object (Colleges)

**Object Name**: `Colleges`  
**Purpose**: Store college basic information and application requirements

#### Field Design:
| Field Name | Field Type | Description | Required |
|------------|------------|-------------|----------|
| college_name | S (Text) | College name | ✓ |
| college_code | S (Text) | College code | |
| location_city | S (Text) | City | |
| location_state | S (Text) | State/Province | |
| location_country | S (Text) | Country | ✓ |
| college_type | L (Picklist-Single) | Type: Public\r\nPrivate\r\nCommunity College\r\nLiberal Arts\r\nResearch University | |
| size_category | L (Picklist-Single) | Size: Small (Under 5,000)\r\nMedium (5,000-15,000)\r\nLarge (Over 15,000) | |
| acceptance_rate | P (Percentage) | Acceptance rate | |
| tuition_in_state | C (Currency) | In-state tuition | |
| tuition_out_state | C (Currency) | Out-of-state tuition | |
| sat_range_low | N (Number) | SAT range - low | |
| sat_range_high | N (Number) | SAT range - high | |
| act_range_low | N (Number) | ACT range - low | |
| act_range_high | N (Number) | ACT range - high | |
| application_deadline | D (Date) | Application deadline | |
| early_decision_deadline | D (Date) | Early decision deadline | |
| website | U (URL) | Official website | |
| ranking_national | N (Number) | National ranking | |
| description | A (Rich Text) | College description | |
| requirements | A (Rich Text) | Application requirements | |

### 7. Student Applications Object (Student_Applications)

**Object Name**: `Student_Applications`  
**Purpose**: Track student college application status

#### Field Design:
| Field Name | Field Type | Description | Required |
|------------|------------|-------------|----------|
| student_contact_id | Y (Lookup) | Link to student contact | ✓ |
| college_id | Y (Lookup) | Link to Colleges object | ✓ |
| application_type | L (Picklist-Single) | Application type: Regular Decision\r\nEarly Decision\r\nEarly Action\r\nRolling Admission | ✓ |
| application_status | L (Picklist-Single) | Status: Planning\r\nIn Progress\r\nSubmitted\r\nUnder Review\r\nAccepted\r\nRejected\r\nWaitlisted\r\nDeferred | ✓ |
| application_deadline | D (Date) | Application deadline | ✓ |
| submitted_date | F (Date/Time) | Submission date | |
| decision_date | D (Date) | Decision date | |
| decision_result | L (Picklist-Single) | Result: Accepted\r\nRejected\r\nWaitlisted\r\nDeferred\r\nPending | |
| scholarship_offered | C (Currency) | Scholarship amount | |
| financial_aid | C (Currency) | Financial aid amount | |
| essay_required | B (Checkbox) | Essay required | |
| essay_completed | B (Checkbox) | Essay completed | |
| recommendation_letters | N (Number) | Number of recommendation letters | |
| transcripts_sent | B (Checkbox) | Transcripts sent | |
| test_scores_sent | B (Checkbox) | Test scores sent | |
| application_fee | C (Currency) | Application fee | |
| fee_waiver | B (Checkbox) | Fee waiver | |
| notes | X (Text Area) | Notes | |
| priority_level | L (Picklist-Single) | Priority: High\r\nMedium\r\nLow | |

### 8. Tasks Object (Tasks)

**Object Name**: `Tasks`  
**Purpose**: Manage various tasks in the application process

#### Field Design:
| Field Name | Field Type | Description | Required |
|------------|------------|-------------|----------|
| task_title | S (Text) | Task title | ✓ |
| task_description | X (Text Area) | Task description | |
| assigned_to_contact_id | Y (Lookup) | Assigned to (Contacts object) | ✓ |
| created_by_contact_id | Y (Lookup) | Created by (Contacts object) | ✓ |
| student_contact_id | Y (Lookup) | Related student | |
| college_id | Y (Lookup) | Related college | |
| task_type | L (Picklist-Single) | Task type: Essay Writing\r\nApplication Submission\r\nDocument Collection\r\nInterview Preparation\r\nScholarship Application\r\nOther | ✓ |
| priority | L (Picklist-Single) | Priority: High\r\nMedium\r\nLow | ✓ |
| status | L (Picklist-Single) | Status: Not Started\r\nIn Progress\r\nCompleted\r\nOverdue\r\nCancelled | ✓ |
| due_date | F (Date/Time) | Due date | |
| completed_date | F (Date/Time) | Completion date | |
| estimated_hours | N (Number) | Estimated hours | |
| actual_hours | N (Number) | Actual hours | |
| progress_percentage | P (Percentage) | Completion percentage | |
| attachments | FL (File) | Attachments | |
| comments | A (Rich Text) | Comments | |

---

## Unified Contact Management Benefits

### 1. Data Consistency
- Single source of truth for all person-related information
- Eliminates duplicate contact information across different roles
- Consistent data validation and formatting

### 2. Flexible Relationship Management
- One person can have multiple roles (e.g., Parent who is also an Alumni)
- Easy to track relationship changes over time
- Supports complex family structures and guardianship arrangements

### 3. Simplified Permissions and Security
- Single permission model for all contact types
- Easier to implement role-based access control
- Consistent audit trail for all contact interactions

### 4. Enhanced Reporting and Analytics
- Unified view of all stakeholders in the application process
- Better insights into communication patterns
- Simplified data export and integration

---

## Java Class Implementation Strategy

### ContactService Class Methods:

#### Core Contact Management:
```java
// Create unified contact
public CCObject createContact(String contactType, Map<String, Object> contactData)

// Update contact information
public CCObject updateContact(String contactId, Map<String, Object> updates)

// Search contacts by type, name, organization
public List<CCObject> searchContacts(String keyword, String contactType, String organization)

// Get contact with all related information
public CCObject getContactDetails(String contactId)
```

#### Relationship Management:
```java
// Create relationship between contacts
public CCObject createContactRelationship(String primaryContactId, String relatedContactId, String relationshipType)

// Get all relationships for a contact
public List<CCObject> getContactRelationships(String contactId)

// Get students for a parent
public List<CCObject> getStudentsForParent(String parentContactId)

// Get parents for a student
public List<CCObject> getParentsForStudent(String studentContactId)
```

#### Profile Management:
```java
// Create/update student profile
public CCObject createStudentProfile(String contactId, Map<String, Object> profileData)

// Create/update parent profile
public CCObject createParentProfile(String contactId, Map<String, Object> profileData)

// Get complete student information (contact + profile)
public CCObject getCompleteStudentInfo(String studentContactId)
```

#### Bulk Operations:
```java
// Import contacts from external source
public List<CCObject> importContacts(List<Map<String, Object>> contactsData)

// Merge duplicate contacts
public CCObject mergeContacts(String primaryContactId, String duplicateContactId)
```

---

## Implementation Priority

1. **Phase 1 - Foundation**: Users, Contacts, Contact_Relationships objects
2. **Phase 2 - Profiles**: Student_Profiles, Parent_Profiles objects  
3. **Phase 3 - Applications**: Colleges, Student_Applications objects
4. **Phase 4 - Task Management**: Tasks object

---

## Migration Strategy from Current Design

1. **Data Migration**: Convert existing Students and Parents data to unified Contacts
2. **Relationship Creation**: Establish Contact_Relationships for existing parent-student links
3. **Profile Separation**: Move role-specific data to Student_Profiles and Parent_Profiles
4. **Code Updates**: Update all Java classes to use unified contact model
5. **Frontend Updates**: Modify frontend components to work with new data structure

---

## Notes

- All objects include standard audit fields (created_date, updated_date, created_by, updated_by)
- Sensitive information (passwords, income) uses encrypted field types
- Establish proper lookup relationships to ensure data integrity
- Consider data permissions and access control
- Create indexes on key fields for improved query performance
- The unified approach provides better scalability and maintainability