import React from "react";

type CabecalhoPiresProps = {
  /** Opções de marcação no canto superior direito (ex.: Pedido / Orçamento ou Romaneio) */
  opcoes?: { label: string; marcado?: boolean }[];
  /** Subtítulo opcional exibido à direita quando não há checkboxes */
  badgeDireita?: string;
};

/**
 * Cabeçalho institucional inspirado no bloco impresso da Pires Bebidas.
 */
export function CabecalhoPires({ opcoes, badgeDireita }: CabecalhoPiresProps) {
  return (
    <div
      className="pires-header"
      style={{
        border: "1.5px solid #1f4d2b",
        backgroundColor: "#eef5ee",
        color: "#1f4d2b",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "56px 1fr auto",
          alignItems: "center",
          gap: "12px",
          padding: "8px 12px",
        }}
      >
        {/* Logo oficial (negativo do favicon/ícone) em quadrado ao lado */}
        <div
          style={{
            width: "52px",
            height: "52px",
            overflow: "hidden",
            border: "1px solid #1f4d2b",
            backgroundColor: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <img
            src="/icons/icon-512x512.png"
            alt="Logo Pires Bebidas"
            width={52}
            height={52}
            style={{
              width: "52px",
              height: "52px",
              objectFit: "cover",
              filter: "invert(1) contrast(1.25)",
              mixBlendMode: "multiply",
              display: "block",
            }}
          />
        </div>

        {/* Nome e descrição central */}
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: "15px",
              fontWeight: 800,
              lineHeight: 1.2,
              letterSpacing: "0.03em",
              textTransform: "uppercase",
            }}
          >
            DISTRIBUIDORA DE BEBIDAS EM GERAL
          </div>
          <div
            style={{
              marginTop: "3px",
              fontSize: "11px",
              fontWeight: 500,
              lineHeight: 1.3,
            }}
          >
            Distribuidor exclusivo do Chopp Palazzo e Refrigerante Jaboti
          </div>
        </div>

        {/* Contatos e caixas de seleção à direita */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: "3px",
            textAlign: "right",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              fontWeight: 700,
              whiteSpace: "nowrap",
            }}
          >
            <span>Fones: (19) 9.9653-7852</span>
            <svg
              viewBox="0 0 24 24"
              width={15}
              height={15}
              style={{ width: "15px", height: "15px", flexShrink: 0 }}
              fill="none"
              stroke="#1f4d2b"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              <path d="M9.5 9.5c.5 2 2 3.5 4 4l1.2-1.2 1.8.8v1.4c0 .5-.4 1-1 1-4.1-.3-7.2-3.4-7.5-7.5 0-.6.5-1 1-1H10.4l.8 1.8-1.7.7z" />
            </svg>
          </div>
          <div style={{ fontSize: "11px" }}>piresbebidas@outlook.com</div>

          {opcoes && opcoes.length > 0 && (
            <div
              style={{
                marginTop: "3px",
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: "3px",
                alignSelf: "flex-end",
              }}
            >
              {opcoes.map((op) => (
                <div
                  key={op.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "11px",
                    fontWeight: 700,
                    letterSpacing: "0.03em",
                    textTransform: "uppercase",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      width: "20px",
                      height: "15px",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "1px solid #1f4d2b",
                      backgroundColor: "#ffffff",
                      fontSize: "11px",
                      lineHeight: 1,
                      fontWeight: 900,
                    }}
                  >
                    {op.marcado ? "X" : ""}
                  </span>
                  <span>{op.label}</span>
                </div>
              ))}
            </div>
          )}

          {badgeDireita && (
            <div
              style={{
                marginTop: "3px",
                border: "1px solid #1f4d2b",
                backgroundColor: "#ffffff",
                padding: "2px 8px",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.03em",
                textTransform: "uppercase",
              }}
            >
              {badgeDireita}
            </div>
          )}
        </div>
      </div>

      {/* Faixa de endereço inferior */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          borderTop: "1px solid #1f4d2b",
          padding: "4px 12px",
          fontSize: "11px",
          fontWeight: 500,
        }}
      >
        <span>Av. Dr. Ivo Xavier Ferreira, 3245 - Pirassununga/SP</span>
        <span>Em frente a Marcenaria Baldin</span>
      </div>
    </div>
  );
}
