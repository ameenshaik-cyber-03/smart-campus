"""
PDF Service – Text extraction and chunking for RAG and Notes/Quiz generation.
"""
import os
import re
from typing import List, Dict, Any
from pypdf import PdfReader
import logging

logger = logging.getLogger(__name__)


def extract_text_and_chunks(file_path: str, chunk_size: int = 800, chunk_overlap: int = 150) -> Dict[str, Any]:
    """
    Extracts text from a PDF file page by page and chunks it into overlapping segments with page citations.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")

    reader = PdfReader(file_path)
    total_pages = len(reader.pages)
    full_text = ""
    chunks = []
    chunk_idx = 0

    for page_num, page in enumerate(reader.pages, start=1):
        try:
            page_text = page.extract_text() or ""
            # Basic cleanup of redundant whitespace while preserving paragraph breaks
            page_text = re.sub(r'[ \t]+', ' ', page_text)
            page_text = re.sub(r'\n{3,}', '\n\n', page_text).strip()
            
            if not page_text:
                continue

            full_text += f"\n--- Page {page_num} ---\n" + page_text

            # Page chunking
            start = 0
            while start < len(page_text):
                end = min(start + chunk_size, len(page_text))
                
                # If we are not at the end of the text, try to find a natural boundary (period, newline, or space)
                if end < len(page_text):
                    boundary = -1
                    for delim in ['. ', '.\n', '\n\n', '\n', ' ']:
                        pos = page_text.rfind(delim, start + chunk_size // 2, end)
                        if pos != -1:
                            boundary = pos + len(delim)
                            break
                    if boundary != -1:
                        end = boundary

                chunk_content = page_text[start:end].strip()
                if len(chunk_content) > 30: # Filter trivial fragments
                    chunks.append({
                        "chunk_index": chunk_idx,
                        "page_number": page_num,
                        "content": chunk_content
                    })
                    chunk_idx += 1

                if end >= len(page_text):
                    break
                start = end - chunk_overlap
                if start >= end:
                    start = end

        except Exception as e:
            logger.error(f"Error extracting text from page {page_num} of {file_path}: {e}")
            continue

    return {
        "total_pages": total_pages,
        "full_text": full_text.strip(),
        "chunks": chunks
    }
