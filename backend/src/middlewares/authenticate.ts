import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { CourseStatus, PrismaClient } from "@prisma/client";

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };

  validatedQuery?: {
    page: string;
    limit: string;
    search?: string;
    email?: string;
    fullName?: string;
    city?: string;
    province?: string;
    isActive?: string;
    expertise?: string;
    availabilityDay?: string;
    sort_by?: string;
    order?: string;
    format?: "csv" | "excel";

    category?: string;
    level?: string;

    serviceType?:
      | "one-on-one"
      | "group"
      | "bootcamp"
      | "shortclass"
      | "live class";
  };

  validatedParams?: {
    id: string;
    slug?: string;
    userId: string;
    currentServiceId?: string;
  };

  validatedBody?: {
    serviceName?: string;
    description?: string | null;
    price?: number;
    strikePrice?: number;

    serviceType?:
      | "one-on-one"
      | "group"
      | "bootcamp"
      | "shortclass"
      | "live class";

    maxParticipants?: number;
    durationDays?: number;

    startDate?: string;
    endDate?: string;
    mentorProfileIds?: string[];

    programAbout?: string;
    totalWeeks?: number;
    totalProjects?: number;

    whatsappGroup?: string;

    slug?: string;
    isFeatured?: boolean;

    category?: string;
    level?: string;
    isActive?: boolean;

    sections?: {
      id?: string;
      type: "BENEFIT" | "MECHANISM" | "SYLLABUS" | "TARGET";
      title: string;
      description: string;
    }[];

    tools?: {
      id?: string;
      name: string;
    }[];

    schedules?: {
      id?: string;
      date: string;
    }[];

    portfolios?: {
      id?: string;
      title: string;
      description?: string;
      menteeName: string;
      projectLink: string;
      thumbnail?: string;
    }[];

    testimonials?: {
      id?: string;
      name: string;
      role?: string;
      comment: string;
      rating: number;
    }[];

    isVerified?: boolean;
  };

  // ✅ TAMBAHAN UNTUK MULTER
  file?: Express.Multer.File;
  files?:
    | Express.Multer.File[]
    | { [fieldname: string]: Express.Multer.File[] };
}

export interface AuthenticatedRequestForMentoringSession extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };

  validatedQuery?: {
    serviceId?: string;

    // NEW
    mentorId?: string;

    // NEW
    date?: string;

    mentorProfileId?: string;

    status?: "scheduled" | "ongoing" | "completed" | "cancelled";

    dateFrom?: string;
    dateTo?: string;

    search?: string;

    sortBy?: "date" | "startTime" | "endTime" | "durationMinutes" | "createdAt";

    sortOrder?: "asc" | "desc";

    page: number;
    limit: number;
  };

  validatedParams?: {
    id: string;
    serviceId?: string;
  };

  validatedBody?: {
    serviceId: string;
    date: string;

    startTime: {
      hour: number;
      minute: number;
    };

    endTime: {
      hour: number;
      minute: number;
    };

    durationMinutes: number;

    meetingLink: string;
    meetingId: string;
    passcode: string;

    pptLink: string;
    recordingLink: string;

    status: string;

    notes?: string;

    mentorProfileIds: string[];
  };
}

export interface AuthenticatedRequestFeedback extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestNotification extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestBooking extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    mentoringServiceId: string;
    mentorProfileId?: string;
    participantIds?: string[];
    referralUsageId?: string;
    paymentType: "FULL" | "INSTALLMENT";
    installmentCount?: number;
    specialRequests?: string;
    bookingDate?: string;
    material?: string; // <-- tambahkan
    expectedOutput?: string; // <-- tambahkan
    startTime?: { hour: number; minute: number };
    endTime?: { hour: number; minute: number };
  };
  validatedParams?: { id: string };
  validatedQuery?: {
    page: number;
    limit: number;
    status?: "pending" | "confirmed" | "completed" | "cancelled";
    sortBy?: "createdAt" | "bookingDate";
    sortOrder?: "asc" | "desc";
    menteeName?: string;
    serviceName?: string;
    usedReferral?: boolean;
    startDate?: string;
    endDate?: string;
    isRescheduled?: boolean;
    hasSession?: boolean;
    format?: "csv" | "excel";
    mentorId?: string;
  };
}

export interface PatchBookingStatusBody {
  status: "pending" | "confirmed" | "completed" | "cancelled";
}

export interface AuthenticatedRequestProject extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestCertificate extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestPractice extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    // Field untuk Create Practice
    mentorId?: string;
    title?: string;
    description?: string;
    thumbnailImages?: string[];
    price?: number;
    practiceType?: string;
    category?: string;
    tags?: string[];
    isActive?: boolean;

    // Kolom tambahan baru
    benefits?: string;
    toolsUsed?: string;
    challenges?: string;
    expectedOutcomes?: string;
    estimatedDuration?: string;
    targetAudience?: string;

    // Field untuk Create Material
    status?: string;
    startDate?: string;
    endDate?: string;

    // Field untuk Upload Practice File
    materialId?: string;
    fileName?: string;

    // Field untuk Create Practice Purchase
    practiceId?: string;
    referralUsageId?: string;

    // Field untuk Create/Update Practice Progress
    userId?: string; // optional, bisa kosong
    isCompleted?: boolean;
    timeSpentSeconds?: number;
    lastAccessed?: Date; // Mendukung input yyyy-mm-dd

    // Practice Submission
    notes?: string;
    files?: string[];
    statusSubmission?: string;

    // Optional penilaian/feedback (diisi nanti oleh mentor)
    kesesuaian?: string;
    kualitas?: string;
    kreativitas?: string;
    kelengkapan?: string;
    komentar?: string;
    saran?: string;
    perluRevisi?: boolean;
  };
  validatedParams?: any;
  validatedQuery?: any;
  file?: Express.Multer.File;
}

export interface AuthenticatedRequestBehavior extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestReferralCode extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?:
    | {
        ownerId: string;
        code: string;
        expiryDate?: Date;
        isActive?: boolean;
      }
    | {
        expiryDate?: Date;
        isActive?: boolean;
      }
    | {
        code: string;
        context:
          | "booking"
          | "practice_purchase"
          | "elearning_subscription"
          | "ayclpurchase";
      }
    | {
        referralCodeId: string;
        amount: number;
        withdrawalMethodId: string;
      }
    | {
        commissionAmount?: number;
        discountAmount?: number;
        commissionPercent?: number;
        discountPercent?: number;
        pointsAwarded?: number;
        isActive?: boolean;
      };
  validatedParams?: {
    id?: string;
  };
  validatedQuery?: {
    page?: number;
    limit?: number;
    isActive?: boolean;
    ownerId?: string;
    referralCodeId?: string;
    productType?: string;
    tier?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    search?: string; // ← tambah
    context?:
      | "booking"
      | "practice_purchase"
      | "elearning_subscription"
      | "ayclpurchase";
  };
}

export interface AuthenticatedRequestPayment extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestWithdrawal extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    userId?: string; // hanya boleh dipakai admin
    type: string; // "bank" | "eWallet"
    providerName: string; // "BCA" | "Dana" | "OVO" dll
    accountNumber: string; // nomor rekening / HP
    accountName?: string; // opsional
  };
  validatedParams?: {
    id?: string;
  };
}

export interface AuthenticatedRequestMentorReport extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedQuery?: {
    page?: string;
    limit?: string;
    sessionId?: string;
    search?: string;
    sortField?: string;
    sortOrder?: "asc" | "desc";
    format?: "csv" | "excel";
  };
  validatedParams?: {
    id?: string; // mentorReport id
    sessionId?: string;
    mentorProfileId?: string;
  };
  validatedBody?: {
    sessionId?: string;
    understanding?: string;
    participation?: string;
    challenges?: string;
    commonQuestions?: string;
    nextFocus?: string;
    additionalNotes?: string;
  };
}

export interface AuthenticatedRequestLog extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestShortLink extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    // POST /api/shortlinks
    shortCode?: string; // custom short code opsional
    originalUrl?: string;
    expiresAt?: string; // opsional, format: yyyy-mm-dd
    isActive?: boolean;

    // PUT /api/shortlinks/:id
    updatedOriginalUrl?: string;
    updatedExpiresAt?: string;
    updatedIsActive?: boolean;
  };

  validatedParams?: {
    id?: string; // untuk /api/shortlinks/:id
    shortCode?: string; // untuk /s/:shortCode
  };

  validatedQuery?: {
    page?: string;
    limit?: string;
    search?: string;
    sort_by?: "createdAt" | "clickCount" | "expiresAt";
    order?: "asc" | "desc";
  };
}

export interface AuthenticatedRequestElearning extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    mentorId?: string;
    title?: string;
    description?: string;
    thumbnailImages?: string[];
    price?: number;
    category?: string;
    tags?: string[];
    targetAudience?: string;
    level?: string;
    estimatedDuration?: string;
    benefits?: string;
    toolsUsed?: string;
    isActive?: boolean;
  };
  validatedParams?: any;
  validatedQuery?: any;
  file?: Express.Multer.File;
}

export interface AuthenticatedRequestSubChapter extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    title: string;
    description?: string;
    orderNumber: number;
    estimatedTime?: string;
    // status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    level?: string;
  };
  validatedParams?: {
    id?: string;
    courseId?: string;
  };
  validatedQuery?: any;
  file?: Express.Multer.File;
}

interface ReorderBody {
  newOrder: string[];
}

export interface AuthenticatedRequestReorderSubChapter extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: ReorderBody;
  validatedParams?: { courseId?: string };
}

export interface AuthenticatedRequestDuplicateSubChapter extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    targetCourseId: string;
  };
  validatedParams?: {
    id?: string;
  };
}

export interface AuthenticatedRequestSubBab extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    title?: string;
    estimatedTime?: string;
    orderNumber?: number;
    status?: CourseStatus;
    // Untuk duplikasi
    targetSubChapterId?: string;
    newTitle?: string;
    // Tambahan untuk reorder
    updates?: {
      subBabId: string;
      newOrderNumber: number;
    }[];
  };
  validatedParams?: {
    id?: string;
    subChapterId?: string;
  };
  validatedQuery?: any;
}

export interface AuthenticatedRequestText extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    title?: string;
    orderNumber?: number;
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    blocks?: {
      orderNumber: number;
      contents?: (
        | {
            type: "heading";
            level: 1 | 2 | 3 | 4 | 5 | 6;
            text: string;
            orderNumber?: number;
          }
        | { type: "paragraph"; text: string; orderNumber?: number }
        | { type: "highlight"; text: string; orderNumber?: number }
        | {
            type: "accordion";
            title: string;
            description?: string;
            orderNumber?: number;
            items: { title: string; content: string; orderNumber: number }[];
          }
        | {
            type: "carousel";
            title: string;
            description?: string;
            cardsPerSlide?: number;
            orderNumber?: number;
            items: {
              title: string;
              image?: string;
              content?: string;
              orderNumber: number;
            }[];
          }
        | {
            type: "content_card";
            title: string;
            description?: string;
            disableExpandableContent: boolean;
            orderNumber?: number;
            items: {
              title: string;
              content: string;
              expandableContent?: string;
              orderNumber: number;
            }[];
          }
        | {
            type: "tab_navigation";
            title: string;
            description?: string;
            orderNumber?: number;
            tabs: { title: string; content: string; orderNumber: number }[];
          }
        | { type: "summary"; orderNumber?: number; comments: string[] }
      )[];
      additionalContents?: (
        | {
            type: "image_video";
            position: "BEFORE" | "AFTER" | "INLINE";
            orderNumber?: number;
            isNewUpload: boolean; // ← tambah ini
            content: {
              url?: string; // ← jadi opsional
              title?: string;
              caption?: string;
              description?: string;
              mediaType: "IMAGE" | "VIDEO";
              thumbnailUrl?: string;
              durationSeconds?: number;
              widthPercent?: number;
            };
          }
        | {
            type: "multiple_choice";
            position: "BEFORE" | "AFTER" | "INLINE";
            orderNumber?: number;
            content: {
              question: string;
              description?: string;
              allowMultiple?: boolean;
              explanation?: string;
              options: {
                content: string;
                isCorrect: boolean;
                orderNumber: number;
              }[];
            };
          }
        | {
            type: "matching";
            position: "BEFORE" | "AFTER" | "INLINE";
            orderNumber?: number;
            content: {
              title?: string;
              instruction?: string;
              maxScore?: number;
              explanation?: string;
              items: {
                content: string;
                side: "LEFT" | "RIGHT";
                orderNumber: number;
                matchWithId?: string;
              }[];
            };
          }
        | {
            type: "interactive_code";
            position: "BEFORE" | "AFTER" | "INLINE";
            orderNumber?: number;
            content: {
              title?: string;
              description?: string;
              language: "PYTHON" | "JAVASCRIPT" | "CPP" | "SQL" | "R";
              initialCode: string;
              isEditable?: boolean;
              expectedResult?: string;
            };
          }
      )[];
    }[];
    quiz?: {
      title: string;
      description?: string;
      timeLimitMinutes?: number;

      questions: {
        questionText: string;
        options: string[];
        correctAnswers: string[];
        explanation?: string;
        orderNumber?: number;
      }[];
    };

    assignment?: {
      title: string;
      description?: string;

      dueDays?: number;

      instructions: {
        instruction: string;
        orderNumber: number;
      }[];

      supportingFiles: {
        name: string;
        type: "DATASET" | "TEMPLATE" | "REFERENCE";
        isNewUpload: boolean; // ← tambah ini
        url?: string; // ← jadi opsional
        pageCount?: number;
        format?: string;
        sizeKB?: number;
      }[];
    };
  };
  validatedParams?: { textId?: string; subBabId?: string; id?: string };
  validatedQuery?: any;
  // files?: Express.Multer.File[];
}

export interface ReorderTextRequest extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedParams?: {
    subBabId: string;
  };
  validatedBody?: {
    orders: {
      id: string;
      orderNumber: number;
    }[];
  };
  validatedQuery?: any;
}

export interface AuthenticatedRequestTextBlock extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedParams?: {
    textId?: string;
    blockId?: string;
  };
  validatedQuery?: any;
  validatedBody?: any;
}

export interface AuthenticatedRequestQuiz extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    title?: string;
    description?: string;
    totalQuestions?: number;
    timeLimitMinutes?: number;
  };
  validatedParams?: {
    subBabId?: string;
    textId?: string;
    id?: string;
    courseId?: string;
  };
  validatedQuery?: any;
}

export interface AuthenticatedRequestQuestion extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    questionText?: string;
    options?: string[];
    correctAnswer?: string;
    explanation?: string;
    orderNumber?: number;
    targetQuizId?: string;
  };
  validatedParams?: {
    id?: string; // bisa questionId atau quizId tergantung route
  };
  validatedQuery?: any;
}

export interface AuthenticatedRequestQuizAttempt extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    answers?: Record<string, string | string[]>;
    score?: number;
    remarks?: string;
    isAutoGraded?: boolean;
  };
  validatedParams?: {
    id?: string; // quizId atau attemptId
  };
  validatedQuery?: any;
}

export interface AuthenticatedRequestAssignment extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    title?: string;
    description?: string;
    dueDays?: number;
  };
  validatedParams?: {
    id?: string; // textId atau assignmentId
    courseId?: string;
  };
  validatedQuery?: {
    includeSubmissions?: boolean;
    page?: number;
    limit?: number;
    sortBy?: "createdAt" | "updatedAt" | "score" | "submittedAt";
    order?: "asc" | "desc";
    search?: string;
    minScore?: number;
    maxScore?: number;
    format?: "csv" | "excel";
  };
}

export interface AuthenticatedRequestElearningSubmission extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    notes?: string;
    files?: string[];
    feedback?: string;
    score?: number;
    gradeBreakdown?: Record<string, number>;
    isRevisionRequired?: boolean;
    revisionDeadline?: string;
  };
  validatedParams?: any;
  validatedQuery?: any;
  file?: Express.Multer.File;
}

export interface AuthenticatedRequestAdminActivityLog extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };

  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningProgress extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningReview extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningCertificate extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningSubscriptionPlan extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningSubscription extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningVideo extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningTextInteractive extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningMatching extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningMultipleChoice extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestInteractiveAttempt extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestELearningExCode extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestAycl extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestAyclBooking extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: any;
  validatedParams?: any;
  validatedQuery?: any;
}

export interface AuthenticatedRequestVoucher extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    code?: string;
    name?: string;
    description?: string;
    discountType?: "PERCENTAGE" | "FLAT";
    discountValue?: number;
    maxDiscountAmount?: number;
    minimumPurchase?: number;
    productScope?: "GLOBAL" | "ELEARNING" | "PRACTICE" | "MENTORING" | "AYCL";
    usageLimit?: number;
    usageLimitPerUser?: number;
    startDate?: Date;
    expiryDate?: Date;
    isActive?: boolean;
    // khusus endpoint validate
    amount?: number;
  };
  validatedParams?: { id?: string };
  validatedQuery?: {
    search?: string;
    productScope?: "GLOBAL" | "ELEARNING" | "PRACTICE" | "MENTORING" | "AYCL";
    discountType?: "PERCENTAGE" | "FLAT"; // ✅ tambahan
    isActive?: boolean;
    page?: number;
    limit?: number;
    sortBy?: "createdAt" | "code" | "name" | "expiryDate";
    order?: "asc" | "desc";
  };
}

export interface AuthenticatedRequestArticle extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    title?: string;
    slug?: string;
    excerpt?: string;
    coverImage?: string;
    // 🔥 DIUBAH: category (string bebas) -> categoryId (relasi ke
    // ArticleCategory).
    categoryId?: string;
    tags?: string[];
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    isRecommended?: boolean;
    elementType?:
      | "HEADING"
      | "PARAGRAPH"
      | "IMAGE"
      | "VIDEO"
      | "TABLE"
      | "HIGHLIGHT"
      | "DIVIDER"
      | "LINK"
      | "TABLE_OF_CONTENT";
    // 🔥 BARU — dipakai createArticleCategorySchema/updateArticleCategorySchema
    // (body: { name }) di endpoint POST/PATCH /api/article/categories.
    name?: string;
    content?: string; // 🔥 BARU — isi komentar, POST /articles/:id/comments
    parentId?: string;
  };
  validatedParams?: {
    id?: string;
    slug?: string;
  };
  validatedQuery?: {
    page?: number;
    limit?: number;
    // 🔥 DIUBAH: category -> categoryId, dipakai filter di
    // GET /articles dan GET /articles/admin.
    categoryId?: string;
    tag?: string;
    search?: string;
    isRecommended?: boolean;
    // Khusus GET /articles/admin & GET /articles/trash
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    sortBy?: "title" | "createdAt" | "updatedAt" | "status";
    sortOrder?: "asc" | "desc";
  };
  file?: Express.Multer.File;
}

export type ArticleBlockContentInput =
  | {
      type: "heading";
      key?: string;
      level: 1 | 2 | 3 | 4 | 5 | 6;
      text: string;
      orderNumber?: number;
    }
  | { type: "paragraph"; key?: string; text: string; orderNumber?: number }
  | { type: "highlight"; key?: string; text: string; orderNumber?: number }
  | {
      type: "divider";
      key?: string;
      style?: "SOLID" | "DASHED";
      orderNumber?: number;
    }
  | {
      type: "table";
      key?: string;
      orderNumber?: number;
      columns: { header: string }[];
      rows: { cells: (string | null)[] }[];
    }
  | {
      type: "link";
      key?: string;
      orderNumber?: number;
      linkText: string;
      linkType: "external_url" | "article_section";
      externalUrl?: string;
      // target ke content block — isi salah satu
      targetKey?: string;
      targetContentBlockId?: string;
      // ATAU target ke gambar/video (additionalContent) — isi salah satu
      targetMediaKey?: string;
      targetAdditionalContentId?: string;
    }
  | {
      type: "table_of_content";
      key?: string;
      orderNumber?: number;
      items: {
        label: string;
        orderNumber: number;
        targetKey?: string;
        targetContentBlockId?: string;
        targetMediaKey?: string;
        targetAdditionalContentId?: string;
      }[];
    };

export type ArticleAdditionalContentInput = {
  type: "image_video";
  key?: string; // biar bisa jadi target Link/TOC lewat targetMediaKey
  position: "BEFORE" | "AFTER" | "INLINE";
  orderNumber?: number;
  isNewUpload: boolean;
  content: {
    url?: string;
    title?: string;
    caption?: string;
    description?: string;
    mediaType: "IMAGE" | "VIDEO";
    thumbnailUrl?: string;
    durationSeconds?: number;
    widthPercent?: number;
  };
};

// ArticleBlockInput, ArticleSingleBlockBody, AuthenticatedRequestArticleContent
// TIDAK BERUBAH — bentuknya sama, cuma isi ArticleBlockContentInput dan
// ArticleAdditionalContentInput di atas yang berubah.

export type ArticleBlockInput = {
  orderNumber: number;
  contents?: ArticleBlockContentInput[];
  additionalContents?: ArticleAdditionalContentInput[];
};

export type ArticleSingleBlockBody = {
  orderNumber?: number;
  contents?: ArticleBlockContentInput[];
  additionalContents?: ArticleAdditionalContentInput[];
};

export interface AuthenticatedRequestArticleContent extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: { blocks: ArticleBlockInput[] } | ArticleSingleBlockBody;
  validatedParams?: { id?: string; blockId?: string };
  validatedQuery?: any;
}

export interface AuthenticatedRequestRedeemCode extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  validatedBody?: {
    // POST /codes (create) & PATCH /codes/:id (update) share this shape —
    // planId/code cuma dipakai saat create, isActive cuma dipakai saat update.
    planId?: string;
    code?: string;
    maxUses?: number;
    expiresAt?: string;
    note?: string;
    isActive?: boolean;
    // POST /redeem
    redeemCode?: string;
  };
  validatedParams?: { id?: string };
  validatedQuery?: {
    page?: number;
    limit?: number;
    search?: string;
    planId?: string;
    isActive?: boolean;
    // Dual-role GET /usages
    userId?: string;
    redeemCodeId?: string;
  };
}

export interface AuthenticatedRequestForm extends Request {
  user?: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };
  // Bentuk body beda-beda per endpoint (lihat z.infer di file validation),
  // jadi controller melakukan cast ke tipe input masing-masing.
  validatedBody?: Record<string, any>;
  validatedParams?: {
    id?: string; // formId
    slug?: string; // slug form (endpoint publik)
    itemId?: string;
    responseId?: string;
    fileId?: string;
    eventId?: string;
  };
  validatedQuery?: {
    page?: number;
    limit?: number;
    search?: string;
    type?: "EVENT" | "NON_EVENT";
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED" | "SUBMITTED" | "ALL";
    sortBy?: "createdAt" | "updatedAt" | "submittedAt";
    sortOrder?: "asc" | "desc";
    startDate?: string; // yyyy-mm-dd (WIB)
    endDate?: string; // yyyy-mm-dd (WIB)
    format?: "csv";
    editToken?: string;
  };
}
 

const prisma = new PrismaClient();

// Role dibaca dari database (di-cache sebentar), bukan dari klaim token, supaya
// role yang dicabut atau akun yang dihapus langsung berlaku tanpa menunggu
// token kedaluwarsa.
const cacheSeconds = Number(process.env.AUTH_ROLE_CACHE_SECONDS ?? 15);
const ROLE_CACHE_MS =
  Number.isFinite(cacheSeconds) && cacheSeconds >= 0 ? cacheSeconds * 1000 : 15000;
const roleCache = new Map<string, { roles: string[] | null; expires: number }>();

setInterval(() => {
  const now = Date.now();
  for (const [key, e] of roleCache) if (e.expires < now) roleCache.delete(key);
}, 60 * 1000).unref();

const getCurrentRoles = async (userId: string) => {
  const hit = roleCache.get(userId);
  if (hit && hit.expires > Date.now()) return hit.roles;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { userRoles: { select: { role: { select: { roleName: true } } } } },
  });
  const roles = user ? user.userRoles.map((ur) => ur.role.roleName) : null;

  roleCache.set(userId, { roles, expires: Date.now() + ROLE_CACHE_MS });
  return roles;
};

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  const token = req.cookies.token;

  if (!token) {
    res.status(401).json({ message: "Unauthorized: No token provided" });
    return;
  }

  let decoded: {
    userId: string;
    roles: string[];
    mentorProfileId?: string;
    email?: string;
    phoneNumber?: string;
    fullName?: string;
  };

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET!) as typeof decoded;
  } catch (err) {
    res.status(401).json({ message: "Invalid or expired token" });
    return;
  }

  try {
    const roles = await getCurrentRoles(decoded.userId);

    if (!roles) {
      res.status(401).json({ message: "Invalid or expired token" });
      return;
    }

    req.user = {
      userId: decoded.userId,
      roles,
      mentorProfileId: decoded.mentorProfileId,
      email: decoded.email,
      phoneNumber: decoded.phoneNumber,
      fullName: decoded.fullName,
    };

    next();
  } catch (err) {
    next(err);
  }
};