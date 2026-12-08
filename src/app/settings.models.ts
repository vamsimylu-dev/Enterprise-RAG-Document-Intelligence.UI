export interface AppSettings {
  applicationName: string;
  applicationVersion: string;
  apiStatus: string;
  ollamaReady: boolean;
  chatModelReady: boolean;
  embeddingModelReady: boolean;
  chatModel: string;
  embeddingModel: string;
  keepAlive: string;
  numPredict: number;
  numThread: number;
  topK: number;
  contextCharactersPerChunk: number;
  maxUploadBytes: number;
  documentStoragePath: string;
  vectorCount: number;
}
