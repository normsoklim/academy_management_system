import { batchesHandlers } from "./batches";
import { certificatesHandlers } from "./certificates";
import { checkoutHandlers } from "./checkout";
import { coursePricesHandlers } from "./course-prices";
import { financeHandlers } from "./finance";
import { groupsHandlers } from "./groups";
import { invitationsHandlers } from "./invitations";
import { learningHandlers } from "./learning";
import { learningReportsHandlers } from "./learning-reports";
import { studentProgressHandlers } from "./student-progress";
import { studioHandlers } from "./studio";
import { courseAccessHandlers } from "./course-access";
import { membershipsHandlers } from "./memberships";
import { myPaymentsHandlers } from "./my-payments";
import { paymentsHandlers } from "./payments";
import { promotionsHandlers } from "./promotions";
import { phase2StoreHandlers } from "./store";
import { systemHandlers } from "./system";
import { trainerHandlers } from "./trainer";

export const phase2Handlers = [
  ...phase2StoreHandlers,
  ...paymentsHandlers,
  ...checkoutHandlers,
  ...coursePricesHandlers,
  ...financeHandlers,
  ...learningHandlers,
  ...studioHandlers,
  ...studentProgressHandlers,
  ...learningReportsHandlers,
  ...courseAccessHandlers,
  ...membershipsHandlers,
  ...myPaymentsHandlers,
  ...promotionsHandlers,
  ...groupsHandlers,
  ...invitationsHandlers,
  ...certificatesHandlers,
  ...trainerHandlers,
  ...batchesHandlers,
  ...systemHandlers,
];
