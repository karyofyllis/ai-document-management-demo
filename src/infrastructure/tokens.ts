import { ServiceIdentifier } from "inversify"
import { IAiSdkChatModelConfig } from "@/infrastructure/ai/ai-sdk-chat-model.gateway.impl"
import { IOpenAiEmbeddingConfig } from "@/infrastructure/ai/openai-embedding.gateway.impl"
import { TDb } from "@/infrastructure/db/client"
import { ITikaConfig } from "@/infrastructure/extraction/tika-text-extractor.gateway.impl"
import { IR2Config } from "@/infrastructure/storage/r2-storage.gateway.impl"

const token = <T>(name: string): ServiceIdentifier<T> => Symbol.for(name)

// DI keys for what the implementations need: the db and their settings
export const INFRA_TOKENS = {
  Db: token<TDb>("Db"),
  R2Config: token<IR2Config>("R2Config"),
  TikaConfig: token<ITikaConfig>("TikaConfig"),
  OpenAiEmbeddingConfig: token<IOpenAiEmbeddingConfig>("OpenAiEmbeddingConfig"),
  AiSdkChatModelConfig: token<IAiSdkChatModelConfig>("AiSdkChatModelConfig"),
  JobMaxAttempts: token<number>("JobMaxAttempts"),
}
