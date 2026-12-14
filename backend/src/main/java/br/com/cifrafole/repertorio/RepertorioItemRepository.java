package br.com.cifrafole.repertorio;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Itens dos repertórios. Só é usado depois de conferir o dono do repertório. */
interface RepertorioItemRepository extends JpaRepository<RepertorioItem, RepertorioItem.Chave> {

	@Query("select i from RepertorioItem i where i.chave.repertorioId in :ids"
			+ " order by i.chave.repertorioId, i.chave.posicao")
	List<RepertorioItem> itensDe(@Param("ids") Collection<UUID> repertorioIds);

	/** Apaga direto no banco, antes de gravar a lista nova nas mesmas posições. */
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("delete from RepertorioItem i where i.chave.repertorioId = :id")
	void apagarItens(@Param("id") UUID repertorioId);
}
