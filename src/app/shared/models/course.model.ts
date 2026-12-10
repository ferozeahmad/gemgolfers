export interface Course {
    id: string;
    clubId: string;
    name: string;
    noOfHoles: number;
    par: number;
    courseRating: number;
    slopeRating: number;
    teeDistanceUnit: string;
    mapSupported: boolean;
    country: string;
    countryGeonameId: number;
    city: string;
    cityGeonameId: number;
    nameForHoles1to9: string;
    nameForHoles10to18: string;
    nameForHoles19to27: string;
    nameForHoles28to36: string;
    /** 'Active' (confirmed), 'In Review' or 'In Complete'. */
    status?: string;
    address?: string | null;
    contacts?: CourseContact[] | null;
}

/** A contact (name, phone, email) for a course. A course can have several. */
export interface CourseContact {
    name: string;
    email: string;
    /** Optional; '' when not provided. Contacts saved before phone existed have no phone key. */
    phone?: string;
}

/** Result of the pre-delete check of a course. */
export interface CourseDeleteInfo {
    /** Human readable list of what still uses the course; empty = safe to delete. */
    usedBy: string[];
    holeIds: string[];
    holeSetIds: string[];
}

export interface CourseHoles {
    id: string;
    courseId: string;
    name: string;
}

export interface CourseHoleSet {
    courseId: string;
    holeSets: number;
    inverted: boolean;
    noOfHoles: number;
    displayName: string;
}

export interface CourseRating {
    courseId: string;
    tee: string;
    courseHoleSets: number;
    courseRating: number;
    slopeRating: number;
    coursePar: number;
}
