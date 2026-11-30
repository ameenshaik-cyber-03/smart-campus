"""
RAG Service – Semantic & Lexical chunk retrieval for context-grounded AI answers.
"""
from typing import List, Dict, Any, Optional
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import logging

logger = logging.getLogger(__name__)


class RAGService:
    def __init__(self):
        pass

    def retrieve_relevant_chunks(
        self,
        query: str,
        chunks: List[Dict[str, Any]],
        top_k: int = 5,
        min_similarity: float = 0.05
    ) -> List[Dict[str, Any]]:
        """
        Retrieves top_k most relevant chunks using TF-IDF cosine similarity.
        chunks: list of dicts with keys: 'id', 'content', 'page_number', 'document_id', 'document_title'
        """
        if not chunks:
            return []

        corpus = [c["content"] for c in chunks]
        
        try:
            vectorizer = TfidfVectorizer(
                stop_words='english',
                ngram_range=(1, 2),
                max_features=5000
            )
            tfidf_matrix = vectorizer.fit_transform(corpus)
            query_vector = vectorizer.transform([query])
            
            similarities = cosine_similarity(query_vector, tfidf_matrix).flatten()
            
            # Rank chunks
            ranked_indices = np.argsort(similarities)[::-1]
            
            results = []
            for idx in ranked_indices:
                score = float(similarities[idx])
                if score >= min_similarity:
                    chunk_data = dict(chunks[idx])
                    chunk_data["similarity_score"] = round(score, 4)
                    results.append(chunk_data)
                    if len(results) >= top_k:
                        break
                        
            return results
        except Exception as e:
            logger.error(f"Error during RAG retrieval: {e}")
            # Fallback to simple keyword overlap if vectorization fails
            return self._keyword_fallback(query, chunks, top_k)

    def _keyword_fallback(
        self, query: str, chunks: List[Dict[str, Any]], top_k: int = 5
    ) -> List[Dict[str, Any]]:
        query_words = set(query.lower().split())
        scored = []
        for c in chunks:
            content_words = set(c["content"].lower().split())
            overlap = len(query_words.intersection(content_words))
            if overlap > 0:
                score = overlap / max(len(query_words), 1)
                item = dict(c)
                item["similarity_score"] = round(score, 4)
                scored.append(item)
        scored.sort(key=lambda x: x["similarity_score"], reverse=True)
        return scored[:top_k]

    def build_rag_context(self, retrieved_chunks: List[Dict[str, Any]]) -> str:
        """
        Builds grounded context string from retrieved chunks with citations.
        """
        if not retrieved_chunks:
            return ""

        context_parts = []
        for i, chunk in enumerate(retrieved_chunks, 1):
            doc_name = chunk.get("document_title", "Document")
            page_num = chunk.get("page_number", "?")
            content = chunk.get("content", "").strip()
            context_parts.append(f"--- [Source {i}: {doc_name}, Page {page_num}] ---\n{content}")

        return "\n\n".join(context_parts)


rag_service = RAGService()
