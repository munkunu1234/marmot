export type MarmotType = 
  | 'togooch'
  | 'joloogch'
  | 'hoolny-horhoyton'
  | 'buteegch'
  | 'uschin'
  | 'tolovlogch'
  | 'setgel-zuih'
  | 'shar-airag';

export interface MarmotStatus {
  id: string; // user ID
  name: string; // user's name
  marmotType: MarmotType;
  updatedAt: number;
}
