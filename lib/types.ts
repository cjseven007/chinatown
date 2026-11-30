export type RoomStatus = "lobby" | "spinning" | "done";

export type Room = {
  id: string;
  name: string;
  adminUid: string; // the host
  status: RoomStatus;
  locked: boolean; // true = nobody new can join
  participantCount?: number; // frozen when the host presses Start
};

export type Participant = {
  uid: string; // = document id
  displayName: string;
  photoURL: string | null;
  receiverUid: string | null; // who I give a gift to
  giverUid: string | null; // who gives a gift to me
};

export type SpinResponse = {
  receiverUid: string;
  receiverName: string;
  alreadySpun: boolean;
  done: boolean;
};
